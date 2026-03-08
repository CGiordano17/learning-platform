import { db } from '@db/connection.js';
import logger from '@utils/logger.js';

interface BloomCalculationResult {
  current_bloom_level: number;
  previous_bloom_level?: number;
  confidence_score: number;
  recommendation: 'advance' | 'consolidate' | 'remediate';
  reason: string;
  cognitive_load_estimate: number;
  should_recalculate: boolean;
}

const BLOOM_LEVELS = {
  1: 'Remember',
  2: 'Understand',
  3: 'Apply',
  4: 'Analyze',
  5: 'Evaluate',
  6: 'Create',
};

/**
 * Bloom's Taxonomy Adaptation Service
 * Calculates learner's current Bloom level and recommends progression
 */
export class BloomAdaptationService {
  /**
   * Calculate learner's current Bloom level based on performance and behavior
   */
  static async calculateBloomLevel(
    learnerId: string,
    programId: string,
    classroomId: string
  ): Promise<BloomCalculationResult> {
    try {
      // Get learner profile
      const profile = await db.queryOne(
        `SELECT * FROM learner_profiles 
         WHERE learner_id = $1 AND program_id = $2`,
        [learnerId, programId]
      );

      if (!profile) {
        throw new Error('Learner profile not found');
      }

      // Get recent quiz responses (last 5)
      const recentResponses = await db.queryMany(
        `SELECT i.is_correct, i.accuracy, i.response_time_ms, 
                i.cognitive_load_estimate, tc.bloom_level
         FROM interactions i
         JOIN transformed_content tc ON i.content_id = tc.id
         WHERE i.learner_id = $1 
         AND tc.program_id = $2
         ORDER BY i.created_at DESC
         LIMIT 5`,
        [learnerId, programId]
      );

      // 1. CALCULATE ACCURACY AT CURRENT BLOOM LEVEL
      const currentBloom = profile.bloom_level_current;
      const responsesAtCurrentLevel = recentResponses.filter(
        (r) => r.bloom_level === currentBloom
      );

      let accuracyScore = 0.5; // Default if no responses
      if (responsesAtCurrentLevel.length > 0) {
        const correctCount = responsesAtCurrentLevel.filter(
          (r) => r.is_correct
        ).length;
        accuracyScore = correctCount / responsesAtCurrentLevel.length;
      }

      // 2. ANALYZE BEHAVIORAL SIGNALS
      const confidenceScore = this.calculateConfidenceFromBehavior(
        responsesAtCurrentLevel
      );

      // 3. CHECK RESPONSE CONSISTENCY
      const isConsistent = this.checkResponseConsistency(responsesAtCurrentLevel);

      // 4. MEASURE COGNITIVE LOAD
      const avgCognitiveLoad = this.calculateAverageCognitiveLoad(
        responsesAtCurrentLevel
      );

      // 5. DECISION LOGIC - Determine recommendation
      let recommendation: 'advance' | 'consolidate' | 'remediate' =
        'consolidate';
      let newBloomLevel = currentBloom;
      let reason = 'Maintaining current level';

      if (accuracyScore >= 0.8 && confidenceScore > 0.7 && isConsistent) {
        // ADVANCE
        recommendation = 'advance';
        newBloomLevel = Math.min(6, currentBloom + 1);
        reason = `High accuracy (${(accuracyScore * 100).toFixed(0)}%), confident, consistent - ready for Bloom level ${newBloomLevel}`;
      } else if (accuracyScore < 0.6 || (confidenceScore < 0.5 && !isConsistent)) {
        // REMEDIATE
        recommendation = 'remediate';
        newBloomLevel = Math.max(1, currentBloom - 1);
        reason = `Struggling (${(accuracyScore * 100).toFixed(0)}% accuracy) or inconsistent - moving to Bloom level ${newBloomLevel} for reinforcement`;
      } else {
        // CONSOLIDATE
        recommendation = 'consolidate';
        newBloomLevel = currentBloom;
        reason = `Moderate performance - consolidating Bloom level ${currentBloom}`;
      }

      // 6. CHECK FOR INSTRUCTOR OVERRIDE
      const override = await db.queryOne(
        `SELECT target_value FROM instructor_overrides 
         WHERE learner_id = $1 AND classroom_id = $2 
         AND override_type = 'bloom_level' AND active = true`,
        [learnerId, classroomId]
      );

      if (override) {
        const overrideLevel = parseInt(override.target_value);
        reason = `Instructor override: Bloom level set to ${overrideLevel}`;
        newBloomLevel = overrideLevel;
      }

      // 7. CALCULATE WHETHER TO TRIGGER RECALCULATION
      const interactionsSinceLastCalc = profile.total_interactions
        ? (profile.total_interactions % 3) + 1
        : 1;
      const shouldRecalculate = interactionsSinceLastCalc >= 3;

      return {
        current_bloom_level: newBloomLevel,
        previous_bloom_level: currentBloom,
        confidence_score: confidenceScore,
        recommendation,
        reason,
        cognitive_load_estimate: avgCognitiveLoad,
        should_recalculate: shouldRecalculate,
      };
    } catch (error) {
      logger.error('Error calculating Bloom level:', error);
      throw error;
    }
  }

  /**
   * Update learner's Bloom level if it changed
   */
  static async updateBloomLevel(
    learnerId: string,
    programId: string,
    newBloomLevel: number
  ): Promise<void> {
    try {
      await db.query(
        `UPDATE learner_profiles 
         SET bloom_level_previous = bloom_level_current,
             bloom_level_current = $1,
             bloom_calculated_at = NOW(),
             updated_at = NOW()
         WHERE learner_id = $2 AND program_id = $3`,
        [newBloomLevel, learnerId, programId]
      );

      logger.info(
        `Updated Bloom level for learner ${learnerId} to ${newBloomLevel}`
      );
    } catch (error) {
      logger.error('Error updating Bloom level:', error);
      throw error;
    }
  }

  /**
   * Get recommended next content based on Bloom level
   */
  static async getRecommendedContent(
    learnerId: string,
    programId: string,
    bloomLevel: number,
    limit: number = 3
  ) {
    try {
      const content = await db.queryMany(
        `SELECT tc.* FROM transformed_content tc
         JOIN concepts c ON tc.concept_id = c.id
         WHERE tc.program_id = $1 
         AND tc.bloom_level = $2
         AND NOT EXISTS (
           SELECT 1 FROM interactions i 
           WHERE i.learner_id = $3 
           AND i.content_id = tc.id
           AND i.created_at > NOW() - INTERVAL '7 days'
         )
         ORDER BY RANDOM()
         LIMIT $4`,
        [programId, bloomLevel, learnerId, limit]
      );

      return content;
    } catch (error) {
      logger.error('Error getting recommended content:', error);
      throw error;
    }
  }

  /**
   * Score content variants by learner preferences
   */
  static scoreContentVariant(
    variant: any,
    learnerProfile: any
  ): number {
    let score = 0.5; // Baseline

    // Bloom match (high priority)
    if (variant.bloom_level === learnerProfile.bloom_level_current) {
      score += 0.3;
    }

    // Learning style match (medium priority)
    if (learnerProfile.detected_learning_style === 'visual' && variant.modality === 'visual') {
      score += learnerProfile.visual_weight * 0.15;
    } else if (learnerProfile.detected_learning_style === 'auditory' && variant.modality === 'audio') {
      score += learnerProfile.auditory_weight * 0.15;
    } else if (learnerProfile.detected_learning_style === 'kinesthetic' && variant.modality === 'tactile') {
      score += learnerProfile.kinesthetic_weight * 0.15;
    }

    // Modality match
    if (learnerProfile.self_reported_modality === 'async' && variant.modality === 'interactive') {
      score += 0.05;
    }

    return Math.min(1, score);
  }

  // ==================== HELPER METHODS ====================

  private static calculateConfidenceFromBehavior(
    responses: any[]
  ): number {
    if (responses.length === 0) return 0.5;

    let confidence = 0.5;

    // Fast response time = confident
    const avgResponseTime =
      responses.reduce((sum, r) => sum + r.response_time_ms, 0) /
      responses.length;
    if (avgResponseTime < 5000) {
      confidence += 0.1;
    }

    // High accuracy = confident
    const accuracy = responses.filter((r) => r.is_correct).length / responses.length;
    if (accuracy > 0.8) {
      confidence += 0.15;
    }

    // Low cognitive load = confident
    const avgCognitiveLoad =
      responses.reduce((sum, r) => sum + r.cognitive_load_estimate, 0) /
      responses.length;
    if (avgCognitiveLoad < 40) {
      confidence += 0.15;
    }

    return Math.min(1, confidence);
  }

  private static checkResponseConsistency(responses: any[]): boolean {
    if (responses.length < 2) return true;

    const correctVsIncorrect = responses.map((r) => r.is_correct);
    const variance =
      correctVsIncorrect.filter((v) => v).length / correctVsIncorrect.length;

    // Consistent if mostly correct or mostly incorrect (not flip-flopping)
    return variance > 0.7 || variance < 0.3;
  }

  private static calculateAverageCognitiveLoad(responses: any[]): number {
    if (responses.length === 0) return 50;

    return (
      responses.reduce((sum, r) => sum + r.cognitive_load_estimate, 0) /
      responses.length
    );
  }

  /**
   * Detect learner's preferred modality based on accuracy
   */
  static detectPreferredModality(
    accuracyByModality: Record<string, number>
  ): string {
    const sorted = Object.entries(accuracyByModality).sort(
      ([, a], [, b]) => b - a
    );
    return sorted[0]?.[0] || 'mixed';
  }

  /**
   * Estimate learner's learning velocity
   */
  static estimateLearningVelocity(
    sessionsCompleted: number,
    conceptsMastered: number,
    avgAccuracy: number
  ): 'slow' | 'moderate' | 'fast' {
    const velocity = (conceptsMastered * avgAccuracy) / Math.max(1, sessionsCompleted);

    if (velocity > 0.8) return 'fast';
    if (velocity > 0.4) return 'moderate';
    return 'slow';
  }
}

export default BloomAdaptationService;
