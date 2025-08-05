import { SageMakerRuntimeClient, InvokeEndpointCommand } from '@aws-sdk/client-sagemaker-runtime'
import { fromEnv } from '@aws-sdk/credential-providers'

interface SageMakerRequest {
  inputs: string
  parameters: {
    max_new_tokens: number
    temperature: number
    top_p: number
    do_sample: boolean
  }
}

interface SageMakerResponse {
  generated_text: string
}

export class SageMakerAIService {
  private client: SageMakerRuntimeClient
  private endpointName: string

  constructor() {
    this.endpointName = process.env.SAGEMAKER_ENDPOINT_NAME || ''
    
    if (!this.endpointName) {
      throw new Error('SAGEMAKER_ENDPOINT_NAME environment variable is required')
    }

    this.client = new SageMakerRuntimeClient({
      region: process.env.AWS_REGION || 'us-east-2',
      credentials: fromEnv()
    })
  }

  async optimizeQuery(
    originalQuery: string,
    explainPlan: any[],
    context: { database: string; issues?: string[] }
  ): Promise<{
    optimizedQuery: string
    explanation: string
    confidence: number
    recommendations: string[]
  }> {
    const prompt = this.buildOptimizationPrompt(originalQuery, explainPlan, context)
    
    try {
      const response = await this.invokeModel(prompt)
      return this.parseOptimizationResponse(response)
    } catch (error) {
      console.error('SageMaker AI optimization error:', error)
      throw new Error('Failed to generate AI optimization recommendations')
    }
  }

  private buildOptimizationPrompt(
    query: string,
    explainPlan: any[],
    context: { database: string; issues?: string[] }
  ): string {
    const explainSummary = explainPlan.map(row => 
      `Table: ${row.table}, Type: ${row.type}, Rows: ${row.rows}, Key: ${row.key || 'none'}, Extra: ${row.Extra || 'none'}`
    ).join('\n')

    const issuesSummary = context.issues?.length 
      ? `\nIdentified Issues:\n${context.issues.map(issue => `- ${issue}`).join('\n')}`
      : ''

    return `You are a MySQL query optimization expert. Analyze the following slow query and provide optimization recommendations.

Original Query:
\`\`\`sql
${query}
\`\`\`

EXPLAIN Plan Results:
${explainSummary}
${issuesSummary}

Database Context: ${context.database}

Please provide:
1. An optimized version of the query
2. Clear explanation of the optimizations made
3. Confidence level (0-100) in the optimization
4. Specific implementation recommendations

Format your response as JSON:
{
  "optimizedQuery": "SQL query here",
  "explanation": "Detailed explanation of optimizations",
  "confidence": 85,
  "recommendations": ["recommendation 1", "recommendation 2"]
}

Focus on:
- Adding appropriate indexes
- Optimizing WHERE clauses
- Improving JOIN conditions
- Reducing rows examined
- Eliminating full table scans

Respond only with valid JSON.`
  }

  private async invokeModel(prompt: string): Promise<string> {
    const payload: SageMakerRequest = {
      inputs: prompt,
      parameters: {
        max_new_tokens: parseInt(process.env.AI_MAX_TOKENS || '2048'),
        temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
        top_p: 0.9,
        do_sample: true
      }
    }

    const command = new InvokeEndpointCommand({
      EndpointName: this.endpointName,
      ContentType: 'application/json',
      Body: JSON.stringify(payload)
    })

    const response = await this.client.send(command)
    
    if (!response.Body) {
      throw new Error('Empty response from SageMaker endpoint')
    }

    const responseText = new TextDecoder().decode(response.Body)
    const parsedResponse: SageMakerResponse[] = JSON.parse(responseText)
    
    if (!parsedResponse || parsedResponse.length === 0) {
      throw new Error('Invalid response format from SageMaker')
    }

    return parsedResponse[0].generated_text
  }

  private parseOptimizationResponse(response: string): {
    optimizedQuery: string
    explanation: string
    confidence: number
    recommendations: string[]
  } {
    try {
      // Extract JSON from the response (remove any extra text)
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error('No JSON found in response')
      }

      const parsed = JSON.parse(jsonMatch[0])
      
      return {
        optimizedQuery: parsed.optimizedQuery || 'No optimization provided',
        explanation: parsed.explanation || 'No explanation provided',
        confidence: Math.min(Math.max(parsed.confidence || 50, 0), 100),
        recommendations: Array.isArray(parsed.recommendations) 
          ? parsed.recommendations 
          : ['Review the optimized query and test in a development environment']
      }
    } catch (error) {
      console.error('Failed to parse AI response:', error)
      console.error('Raw response:', response)
      
      // Fallback response
      return {
        optimizedQuery: 'Unable to generate optimized query',
        explanation: 'AI service encountered an error while processing the optimization request',
        confidence: 0,
        recommendations: [
          'Please try again later',
          'Consider manual optimization using EXPLAIN analysis'
        ]
      }
    }
  }

  async getStatus(): Promise<{ available: boolean; model: string; endpoint: string }> {
    try {
      // Simple health check by making a minimal request
      const testPrompt = "SELECT 1"
      const payload: SageMakerRequest = {
        inputs: testPrompt,
        parameters: {
          max_new_tokens: 10,
          temperature: 0.1,
          top_p: 0.9,
          do_sample: false
        }
      }

      const command = new InvokeEndpointCommand({
        EndpointName: this.endpointName,
        ContentType: 'application/json',
        Body: JSON.stringify(payload)
      })

      await this.client.send(command)
      
      return {
        available: true,
        model: process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
        endpoint: this.endpointName
      }
    } catch (error) {
      console.error('SageMaker health check failed:', error)
      return {
        available: false,
        model: process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
        endpoint: this.endpointName
      }
    }
  }
}

export const sagemakerAI = new SageMakerAIService()
