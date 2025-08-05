/**
 * AI Query Optimizer using Hugging Face Inference API
 * Integrates with existing EXPLAIN analysis to provide AI-powered query optimization
 */

interface OptimizationRequest {
  originalQuery: string
  explainPlan: any[]
  database: string
  performanceIssues: string[]
  currentRecommendations: any[]
}

interface AIOptimizationResult {
  optimizedQuery: string
  explanation: string
  expectedImprovements: string[]
  confidence: number
  reasoning: string
}

export class AIQueryOptimizer {
  private apiKey: string
  private modelId = "unsloth/Qwen3-Coder-480B-A35B-Instruct"
  private baseUrl = "https://api-inference.huggingface.co/models"

  constructor() {
    this.apiKey = process.env.HUGGINGFACE_API_KEY || ''
    
    if (!this.apiKey) {
      console.warn('HUGGINGFACE_API_KEY not found. AI optimization will be disabled.')
    }
  }

  /**
   * Check if AI optimization is available
   */
  isAvailable(): boolean {
    return !!this.apiKey
  }

  /**
   * Generate AI-optimized query based on EXPLAIN analysis
   */
  async optimizeQuery(request: OptimizationRequest): Promise<AIOptimizationResult> {
    if (!this.isAvailable()) {
      throw new Error('AI optimization is not available. Please configure HUGGINGFACE_API_KEY.')
    }

    try {
      const prompt = this.buildOptimizationPrompt(request)
      const response = await this.callHuggingFaceAPI(prompt)
      return this.parseAIResponse(response)
    } catch (error) {
      console.error('AI optimization failed:', error)
      throw new Error('Failed to generate AI-optimized query. Please try again.')
    }
  }

  /**
   * Build the optimization prompt for the AI model
   */
  private buildOptimizationPrompt(request: OptimizationRequest): string {
    const { originalQuery, explainPlan, performanceIssues, currentRecommendations } = request

    return `You are a MySQL query optimization expert. Based on the EXPLAIN analysis and performance issues, provide an optimized version of the query.

ORIGINAL QUERY:
${originalQuery}

EXPLAIN PLAN ANALYSIS:
${JSON.stringify(explainPlan, null, 2)}

PERFORMANCE ISSUES IDENTIFIED:
${performanceIssues.map(issue => `- ${issue}`).join('\n')}

CURRENT RECOMMENDATIONS:
${currentRecommendations.map((rec, i) => `${i + 1}. ${rec.title}: ${rec.description}`).join('\n')}

TASK:
Please provide an optimized version of the query that addresses the performance issues. Focus on:
1. Improving index usage
2. Reducing rows examined
3. Eliminating full table scans
4. Optimizing JOIN operations
5. Improving WHERE clause efficiency

RESPONSE FORMAT (JSON):
{
  "optimizedQuery": "-- Your optimized SQL query here",
  "explanation": "Brief explanation of what was changed and why",
  "expectedImprovements": ["List of expected performance improvements"],
  "confidence": 85,
  "reasoning": "Detailed reasoning behind the optimizations"
}

Provide only the JSON response, no additional text.`
  }

  /**
   * Call Hugging Face Inference API
   */
  private async callHuggingFaceAPI(prompt: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/${this.modelId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: prompt,
        parameters: {
          max_new_tokens: 2048,
          temperature: 0.7,
          top_p: 0.8,
          top_k: 20,
          repetition_penalty: 1.05,
          return_full_text: false
        }
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`HuggingFace API error: ${response.status} - ${errorText}`)
    }

    const result = await response.json()
    
    // Handle different response formats
    if (Array.isArray(result) && result[0]?.generated_text) {
      return result[0].generated_text
    } else if (result.generated_text) {
      return result.generated_text
    } else {
      throw new Error('Unexpected API response format')
    }
  }

  /**
   * Parse AI response and extract optimization result
   */
  private parseAIResponse(response: string): AIOptimizationResult {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error('No JSON found in AI response')
      }

      const parsed = JSON.parse(jsonMatch[0])
      
      // Validate required fields
      if (!parsed.optimizedQuery || !parsed.explanation) {
        throw new Error('Invalid AI response format')
      }

      return {
        optimizedQuery: parsed.optimizedQuery,
        explanation: parsed.explanation,
        expectedImprovements: parsed.expectedImprovements || [],
        confidence: parsed.confidence || 75,
        reasoning: parsed.reasoning || 'AI-generated optimization based on EXPLAIN analysis'
      }
    } catch (error) {
      console.error('Failed to parse AI response:', error)
      
      // Fallback: try to extract SQL from response
      const sqlMatch = response.match(/(?:SELECT|WITH|UPDATE|DELETE)[\s\S]*?(?=;|$)/i)
      
      return {
        optimizedQuery: sqlMatch ? sqlMatch[0].trim() : 'Unable to generate optimized query',
        explanation: 'AI optimization completed but response parsing failed',
        expectedImprovements: ['Check manual review needed'],
        confidence: 50,
        reasoning: 'Fallback optimization due to response parsing issues'
      }
    }
  }

  /**
   * Test AI connectivity and model availability
   */
  async testConnection(): Promise<boolean> {
    if (!this.isAvailable()) {
      return false
    }

    try {
      const testPrompt = "SELECT 1 FROM information_schema.tables LIMIT 1;"
      await this.callHuggingFaceAPI(`Optimize this SQL query: ${testPrompt}`)
      return true
    } catch (error) {
      console.error('AI connection test failed:', error)
      return false
    }
  }
}

// Export singleton instance
export const aiQueryOptimizer = new AIQueryOptimizer()
