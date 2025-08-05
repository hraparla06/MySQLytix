import { SageMakerRuntimeClient, InvokeEndpointCommand } from '@aws-sdk/client-sagemaker-runtime'
import { fromIni, fromEnv } from '@aws-sdk/credential-providers'

interface QueryOptimizationRequest {
  query: string
  explainPlan: any[]
  context: {
    database: string
    executionTime?: string
    rowsExamined?: number
    frequency?: number
  }
}

interface AIRecommendation {
  id: string
  type: 'index' | 'rewrite' | 'configuration' | 'architecture'
  severity: 'critical' | 'high' | 'medium' | 'low'
  title: string
  description: string
  sqlCommand?: string
  optimizedQuery?: string
  expectedImprovement: string
  businessImpact: string
  implementationEffort: 'low' | 'medium' | 'high'
  riskLevel: 'low' | 'medium' | 'high'
  confidence: number // 0-100
  reasoning: string
}

interface AIOptimizationResponse {
  recommendations: AIRecommendation[]
  optimizedQuery?: string
  performanceScore: number
  summary: string
  estimatedImprovements: {
    executionTime: string
    resourceUsage: string
    scalability: string
  }
}

class SageMakerQueryOptimizer {
  private client: SageMakerRuntimeClient
  private endpointName: string

  constructor() {
    console.log('Initializing SageMaker client...')
    console.log('AWS_REGION:', process.env.AWS_REGION || 'us-east-2')
    console.log('AWS_ACCESS_KEY_ID present:', !!process.env.AWS_ACCESS_KEY_ID)
    console.log('AWS_PROFILE:', process.env.AWS_PROFILE || 'default')
    
    // Try multiple credential sources in order
    const credentialsProvider = process.env.AWS_ACCESS_KEY_ID 
      ? fromEnv() 
      : fromIni({ profile: process.env.AWS_PROFILE || 'default' })

    console.log('Using credentials provider:', process.env.AWS_ACCESS_KEY_ID ? 'fromEnv' : 'fromIni')

    this.client = new SageMakerRuntimeClient({
      region: process.env.AWS_REGION || 'us-east-2',
      credentials: credentialsProvider,
    })
    this.endpointName = process.env.SAGEMAKER_ENDPOINT_NAME || ''
  }

  private buildOptimizationPrompt(request: QueryOptimizationRequest): string {
    const { query, explainPlan, context } = request

    // Use Qwen chat format for better response quality
    const systemMessage = "You are a senior MySQL Database Administrator with 15+ years of experience optimizing high-performance databases."
    
    const userMessage = `Analyze this MySQL query for optimization opportunities:

## Query Information
- **SQL**: ${query}
- **Database**: ${context.database}
- **Execution Time**: ${context.executionTime || 'Unknown'}ms
- **Rows Examined**: ${context.rowsExamined?.toLocaleString() || 'Unknown'}
- **Frequency**: ${context.frequency || 'Unknown'}/min

## EXPLAIN Plan Analysis
${JSON.stringify(explainPlan, null, 2)}

Please provide detailed optimization recommendations including:
1. Performance Assessment (0-100 score with reasoning)
2. Critical Issues (immediate attention required)
3. Optimization Recommendations (specific SQL commands)
4. Business Impact (user experience improvements)  
5. Implementation Priority (risk vs benefit analysis)

Provide your complete analysis and recommendations.`

    // Format for Qwen chat template
    return `<|im_start|>system
${systemMessage}<|im_end|>
<|im_start|>user
${userMessage}<|im_end|>
<|im_start|>assistant`
  }

  async optimizeQuery(request: QueryOptimizationRequest): Promise<AIOptimizationResponse> {
    try {
      const prompt = this.buildOptimizationPrompt(request)
      
      const payload = {
        inputs: prompt,
        parameters: {
          max_new_tokens: parseInt(process.env.AI_MAX_TOKENS || '4096'),
          temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
          top_p: 0.9,
          do_sample: true,
          stop: ["<|im_end|>"]
        }
      }

      const command = new InvokeEndpointCommand({
        EndpointName: this.endpointName,
        ContentType: 'application/json',
        Body: JSON.stringify(payload)
      })

      console.log('Invoking SageMaker endpoint:', this.endpointName)
      console.log('Request payload size:', JSON.stringify(payload).length, 'bytes')
      
      const response = await this.client.send(command)
      console.log('SageMaker response received, status:', response.ContentType)
      
      if (!response.Body) {
        throw new Error('No response body from SageMaker endpoint')
      }

      const responseBody = JSON.parse(new TextDecoder().decode(response.Body))
      console.log('SageMaker raw response:', JSON.stringify(responseBody, null, 2))

      // Parse the AI response - Qwen2.5-Coder typically returns an array with generated_text
      let generatedText = ''
      if (Array.isArray(responseBody) && responseBody[0]?.generated_text) {
        generatedText = responseBody[0].generated_text
      } else if (responseBody.generated_text) {
        generatedText = responseBody.generated_text
      } else if (typeof responseBody === 'string') {
        generatedText = responseBody
      } else {
        throw new Error('Unexpected response format from SageMaker')
      }

      console.log('Generated text preview:', generatedText.substring(0, 200) + '...')

      // Extract only the AI's response by removing the original prompt
      let aiOnlyResponse = '';
      
      // The AI response includes our original prompt plus the generated content
      // We need to extract only the generated content after our prompt
      
      // First, look for the assistant response marker - this is the most reliable method
      const assistantMarker = '<|im_start|>assistant\n';
      const assistantIndex = generatedText.indexOf(assistantMarker);
      
      if (assistantIndex !== -1) {
        // Extract everything after the assistant marker
        aiOnlyResponse = generatedText.substring(assistantIndex + assistantMarker.length);
        
        // Remove any ending tokens
        aiOnlyResponse = aiOnlyResponse.replace(/<\|im_end\|>/g, '').trim();
        
        console.log('✅ Successfully extracted AI response using assistant marker');
      } else {
        // Fallback: Look for common patterns that indicate the start of AI analysis
        const patterns = [
          '## Performance Assessment',
          '### Performance Assessment', 
          '**Performance Assessment**',
          'Performance Assessment',
          'Based on the provided query analysis',
          'Here is my analysis',
          'Analysis of the MySQL query',
          '## Analysis',
          '**Analysis**',
          'Looking at this query',
          'This query can be optimized'
        ];
        
        let foundPattern = false;
        for (const pattern of patterns) {
          const patternIndex = generatedText.indexOf(pattern);
          if (patternIndex !== -1) {
            aiOnlyResponse = generatedText.substring(patternIndex);
            foundPattern = true;
            console.log(`✅ Found AI response using pattern: "${pattern}"`);
            break;
          }
        }
        
        // If no pattern found, try to remove everything before common AI response starters
        if (!foundPattern) {
          // Look for score patterns like "Score: 50" or "Rating: 30/100"
          const scorePatterns = [
            /Score:\s*\d+/i,
            /Rating:\s*\d+/i,
            /\*\*Score\*\*:\s*\d+/i,
            /\*\*Rating\*\*:\s*\d+/i
          ];
          
          for (const pattern of scorePatterns) {
            const match = generatedText.match(pattern);
            if (match) {
              const matchIndex = generatedText.indexOf(match[0]);
              // Look backwards to find the start of this section
              const sectionStart = generatedText.lastIndexOf('\n', matchIndex);
              aiOnlyResponse = generatedText.substring(sectionStart > 0 ? sectionStart + 1 : matchIndex);
              foundPattern = true;
              console.log(`✅ Found AI response using score pattern: "${match[0]}"`);
              break;
            }
          }
        }
        
        // Last resort: return the full response but warn about it
        if (!foundPattern) {
          aiOnlyResponse = generatedText;
          console.log('⚠️  Could not extract AI response cleanly, returning full response');
        }
      }

      console.log('Extracted AI response length:', aiOnlyResponse.length);
      console.log('AI response preview (cleaned):', aiOnlyResponse.substring(0, 200) + '...');
      
      // Parse the AI response to extract score and format sections
      const parsedResponse = this.parseAIResponse(aiOnlyResponse);
      
      // Create a structured response with parsed AI content
      const simpleResponse: AIOptimizationResponse = {
        recommendations: [{
          id: 'ai-recommendation-1',
          type: 'rewrite',
          severity: this.mapScoreToSeverity(parsedResponse.score),
          title: 'AI Query Analysis',
          description: `AI-generated optimization analysis (Score: ${parsedResponse.score}/100)`,
          reasoning: parsedResponse.formattedAnalysis,
          expectedImprovement: parsedResponse.expectedImprovement || 'See AI analysis for details',
          businessImpact: parsedResponse.businessImpact || 'See AI analysis for details',
          implementationEffort: parsedResponse.implementationEffort || 'medium',
          riskLevel: parsedResponse.riskLevel || 'medium',
          confidence: Math.max(parsedResponse.score || 70, 50) // Use AI score as confidence, minimum 50
        }],
        performanceScore: parsedResponse.score || 70,
        summary: `AI analysis completed - Performance Score: ${parsedResponse.score || 70}/100`,
        estimatedImprovements: {
          executionTime: parsedResponse.estimatedImprovements?.executionTime || 'See AI analysis',
          resourceUsage: parsedResponse.estimatedImprovements?.resourceUsage || 'See AI analysis', 
          scalability: parsedResponse.estimatedImprovements?.scalability || 'See AI analysis'
        }
      }

      console.log('Returning simplified AI response')
      return simpleResponse

    } catch (error) {
      console.error('SageMaker optimization error:', error)
      console.error('Error details:', {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : 'No stack trace',
        name: error instanceof Error ? error.name : 'Unknown error type'
      })
      
      // Return fallback response
      return this.getFallbackResponse(request)
    }
  }

  private parseAIResponse(aiResponse: string): {
    score: number;
    formattedAnalysis: string;
    expectedImprovement?: string;
    businessImpact?: string;
    implementationEffort?: 'low' | 'medium' | 'high';
    riskLevel?: 'low' | 'medium' | 'high';
    estimatedImprovements?: {
      executionTime?: string;
      resourceUsage?: string;
      scalability?: string;
    };
  } {
    // Extract the performance score from the AI response
    let score = 70; // Default score
    const scorePatterns = [
      /Score[:\s]*(\d+)(?:\/100)?/i,
      /Rating[:\s]*(\d+)(?:\/100)?/i,
      /\*\*Score\*\*[:\s]*(\d+)(?:\/100)?/i,
      /\*\*Rating\*\*[:\s]*(\d+)(?:\/100)?/i,
      /Performance[:\s]+(\d+)(?:\/100)?/i
    ];

    for (const pattern of scorePatterns) {
      const match = aiResponse.match(pattern);
      if (match && match[1]) {
        score = parseInt(match[1], 10);
        console.log(`✅ Extracted AI score: ${score}/100`);
        break;
      }
    }

    // Parse the response into readable sections
    const sections = this.extractSections(aiResponse);
    console.log('🔍 Extracted sections:', Object.keys(sections));
    const formattedAnalysis = this.formatAnalysis(sections, aiResponse);

    // Extract specific values from the analysis
    const expectedImprovement = this.extractExpectedImprovement(aiResponse);
    const businessImpact = this.extractBusinessImpact(aiResponse);
    const implementationEffort = this.extractImplementationEffort(aiResponse);
    const riskLevel = this.extractRiskLevel(aiResponse);

    return {
      score,
      formattedAnalysis,
      expectedImprovement,
      businessImpact,
      implementationEffort,
      riskLevel,
      estimatedImprovements: {
        executionTime: expectedImprovement || 'See detailed analysis',
        resourceUsage: 'Optimized resource utilization expected',
        scalability: 'Improved scalability with optimizations'
      }
    };
  }

  private extractSections(text: string): Record<string, string> {
    const sections: Record<string, string> = {};
    
    // Define section patterns to look for
    const sectionPatterns = [
      { key: 'performance', patterns: ['### Performance Assessment', '## Performance Assessment', '**Performance Assessment**'] },
      { key: 'critical', patterns: ['### Critical Issues', '## Critical Issues', '**Critical Issues**'] },
      { key: 'recommendations', patterns: ['### Index Recommendations', '### Optimization Recommendations', '## Index Recommendations'] },
      { key: 'rewrite', patterns: ['### Query Rewrite', '### Query Rewrite Suggestions', '**Query Rewrite**'] },
      { key: 'business', patterns: ['### Business Impact', '## Business Impact', '**Business Impact**'] },
      { key: 'priority', patterns: ['### Implementation Priority', '## Implementation Priority'] }
    ];

    let currentSection = '';
    let currentContent = '';

    const lines = text.split('\n');
    
    for (const line of lines) {
      let foundSection = false;
      
      // Check if this line starts a new section
      for (const section of sectionPatterns) {
        for (const pattern of section.patterns) {
          if (line.includes(pattern)) {
            // Save previous section if it exists
            if (currentSection && currentContent.trim()) {
              sections[currentSection] = currentContent.trim();
            }
            currentSection = section.key;
            currentContent = '';
            foundSection = true;
            break;
          }
        }
        if (foundSection) break;
      }
      
      // If not a section header, add to current content
      if (!foundSection && currentSection) {
        currentContent += line + '\n';
      }
    }
    
    // Save the last section
    if (currentSection && currentContent.trim()) {
      sections[currentSection] = currentContent.trim();
    }

    return sections;
  }

  private formatAnalysis(sections: Record<string, string>, originalText?: string): string {
    let formatted = '';

    // Order sections logically
    const sectionOrder = [
      { key: 'performance', title: '🎯 Performance Assessment' },
      { key: 'critical', title: '🚨 Critical Issues' },
      { key: 'recommendations', title: '💡 Optimization Recommendations' },
      { key: 'rewrite', title: '✏️ Query Rewrite Suggestions' },
      { key: 'business', title: '📈 Business Impact' },
      { key: 'priority', title: '⚡ Implementation Priority' }
    ];

    for (const section of sectionOrder) {
      if (sections[section.key]) {
        formatted += `## ${section.title}\n\n`;
        formatted += this.cleanSectionContent(sections[section.key]);
        formatted += '\n\n---\n\n';
      }
    }

    // If no sections found, return the original text but cleaned up
    if (!formatted.trim() && originalText) {
      console.log('⚠️  No sections found, returning cleaned original text');
      formatted = this.cleanSectionContent(originalText);
    } else if (!formatted.trim()) {
      formatted = this.cleanSectionContent(Object.values(sections).join('\n\n') || 'No detailed analysis available');
    }

    return formatted.trim();
  }

  private cleanSectionContent(content: string): string {
    return content
      .replace(/\n\s*\n\s*\n/g, '\n\n') // Remove excessive line breaks
      .replace(/^\s*[-*]\s*/gm, '• ') // Convert dashes to bullet points
      .replace(/```sql\n/g, '```sql\n') // Preserve SQL code blocks
      .replace(/```\n/g, '```\n') // Preserve code block endings
      .trim();
  }

  private extractExpectedImprovement(text: string): string | undefined {
    const patterns = [
      /Expected\s+Improvement[:\s]*([^.\n]+)/i,
      /performance\s+improvement[:\s]*([^.\n]+)/i,
      /(\d+%\s*[-–]\s*\d+%.*?(?:improvement|reduction|faster))/i,
      /(\d+%.*?(?:improvement|reduction|faster))/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return undefined;
  }

  private extractBusinessImpact(text: string): string | undefined {
    const businessSection = text.match(/##?\s*Business Impact[:\s]*([^#]*?)(?=##|$)/is);
    if (businessSection && businessSection[1]) {
      return businessSection[1].trim().substring(0, 200) + '...';
    }
    return undefined;
  }

  private extractImplementationEffort(text: string): 'low' | 'medium' | 'high' | undefined {
    const effortPatterns = [
      /Implementation.*?Effort[:\s]*(\w+)/i,
      /Effort[:\s]*(\w+)/i,
      /(low|medium|high)\s+effort/i
    ];

    for (const pattern of effortPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const effort = match[1].toLowerCase();
        if (['low', 'medium', 'high'].includes(effort)) {
          return effort as 'low' | 'medium' | 'high';
        }
      }
    }

    return undefined;
  }

  private extractRiskLevel(text: string): 'low' | 'medium' | 'high' | undefined {
    const riskPatterns = [
      /Risk[:\s]*(\w+)/i,
      /(low|medium|high)\s+risk/i,
      /Risk\s+Level[:\s]*(\w+)/i
    ];

    for (const pattern of riskPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const risk = match[1].toLowerCase();
        if (['low', 'medium', 'high'].includes(risk)) {
          return risk as 'low' | 'medium' | 'high';
        }
      }
    }

    return undefined;
  }

  private mapScoreToSeverity(score: number): 'critical' | 'high' | 'medium' | 'low' {
    if (score < 30) return 'critical';
    if (score < 50) return 'high';
    if (score < 70) return 'medium';
    return 'low';
  }

  private getFallbackResponse(request: QueryOptimizationRequest): AIOptimizationResponse {
    return {
      recommendations: [
        {
          id: 'fallback-1',
          type: 'configuration',
          severity: 'medium',
          title: 'AI Analysis Unavailable',
          description: 'AI optimization service is temporarily unavailable. Please review the rule-based recommendations.',
          expectedImprovement: 'Use rule-based analysis',
          businessImpact: 'Manual review recommended',
          implementationEffort: 'low',
          riskLevel: 'low',
          confidence: 50,
          reasoning: 'Fallback recommendation due to AI service unavailability'
        }
      ],
      performanceScore: 50,
      summary: 'AI analysis service is currently unavailable. Please use rule-based recommendations.',
      estimatedImprovements: {
        executionTime: 'Analysis pending',
        resourceUsage: 'Analysis pending', 
        scalability: 'Analysis pending'
      }
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const testRequest: QueryOptimizationRequest = {
        query: 'SELECT 1',
        explainPlan: [],
        context: { database: 'test' }
      }

      await this.optimizeQuery(testRequest)
      return true
    } catch (error) {
      console.error('SageMaker connection test failed:', error)
      return false
    }
  }
}

// Create and export singleton instance
export const sagemakerOptimizer = new SageMakerQueryOptimizer()

export { SageMakerQueryOptimizer, type AIRecommendation, type AIOptimizationResponse }
export default SageMakerQueryOptimizer
