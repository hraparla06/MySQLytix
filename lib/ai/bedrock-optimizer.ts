import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime'
import { fromIni, fromEnv } from '@aws-sdk/credential-providers'
import { QueryOptimizationRequest, AIOptimizationResponse, AIRecommendation, AIProvider } from './types'

class BedrockClaudeOptimizer implements AIProvider {
  private client: BedrockRuntimeClient
  private modelId: string

  constructor() {
    console.log('Initializing Bedrock Claude client...')
    console.log('AWS_REGION:', process.env.AWS_REGION || 'us-east-2')
    console.log('AWS_ACCESS_KEY_ID present:', !!process.env.AWS_ACCESS_KEY_ID)
    console.log('AWS_PROFILE:', process.env.AWS_PROFILE || 'default')
    
    // Try multiple credential sources in order
    const credentialsProvider = process.env.AWS_ACCESS_KEY_ID 
      ? fromEnv() 
      : fromIni({ profile: process.env.AWS_PROFILE || 'default' })

    console.log('Using credentials provider:', process.env.AWS_ACCESS_KEY_ID ? 'fromEnv' : 'fromIni')

    this.client = new BedrockRuntimeClient({
      region: process.env.AWS_REGION || 'us-east-2',
      credentials: credentialsProvider,
    })
    this.modelId = process.env.BEDROCK_MODEL_ID || 'anthropic.claude-sonnet-4-20250514-v1:0'
    
    console.log('Bedrock model ID:', this.modelId)
  }

  private buildOptimizationPrompt(request: QueryOptimizationRequest): string {
    const { query, explainPlan, context } = request

    const userMessage = `You are a senior MySQL Database Administrator with 15+ years of experience optimizing high-performance databases.

Analyze this MySQL query for optimization opportunities:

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

    // Return just the user message for Messages API
    return userMessage
  }

  async optimizeQuery(request: QueryOptimizationRequest): Promise<AIOptimizationResponse> {
    try {
      const prompt = this.buildOptimizationPrompt(request)
      
      // Use Messages API format for Claude Sonnet 4
      const requestBody = {
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt
              }
            ]
          }
        ],
        max_tokens: parseInt(process.env.AI_MAX_TOKENS || '2000'),
        temperature: parseFloat(process.env.AI_TEMPERATURE || '0.7'),
        top_p: 0.9,
        anthropic_version: "bedrock-2023-05-31"
      }

      const command = new InvokeModelCommand({
        modelId: this.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(requestBody)
      })

      console.log('Invoking Bedrock Claude model:', this.modelId)
      console.log('Request body size:', JSON.stringify(requestBody).length, 'bytes')
      
      const response = await this.client.send(command)
      console.log('Bedrock response received, content type:', response.contentType)
      
      if (!response.body) {
        throw new Error('No response body from Bedrock Claude')
      }

      const decodedBody = new TextDecoder().decode(response.body)
      const parsedBody = JSON.parse(decodedBody)
      console.log('Bedrock raw response:', JSON.stringify(parsedBody, null, 2))

      // Extract the text from Messages API response
      const generatedText = parsedBody.content?.[0]?.text || ''
      
      if (!generatedText) {
        throw new Error('No content text in Bedrock Messages API response')
      }

      console.log('Generated text preview:', generatedText.substring(0, 200) + '...')

      // Parse the AI response to extract score and format sections
      const parsedResponse = this.parseAIResponse(generatedText)
      
      // Create a structured response with parsed AI content
      const optimizationResponse: AIOptimizationResponse = {
        recommendations: [{
          id: 'claude-recommendation-1',
          type: 'rewrite',
          severity: this.mapScoreToSeverity(parsedResponse.score),
          title: 'Claude AI Query Analysis',
          description: `Claude Sonnet 4 optimization analysis (Score: ${parsedResponse.score}/100)`,
          reasoning: parsedResponse.formattedAnalysis,
          expectedImprovement: parsedResponse.expectedImprovement || 'See Claude analysis for details',
          businessImpact: parsedResponse.businessImpact || 'See Claude analysis for details',
          implementationEffort: parsedResponse.implementationEffort || 'medium',
          riskLevel: parsedResponse.riskLevel || 'medium',
          confidence: 85 // Fixed confidence score for Claude Sonnet 4 recommendations (not performance score)
        }],
        performanceScore: parsedResponse.score || 50,
        summary: `Claude Sonnet 4 analysis completed`,
        estimatedImprovements: {
          executionTime: parsedResponse.estimatedImprovements?.executionTime || 'See Claude analysis',
          resourceUsage: parsedResponse.estimatedImprovements?.resourceUsage || 'See Claude analysis', 
          scalability: parsedResponse.estimatedImprovements?.scalability || 'See Claude analysis'
        }
      }

      console.log('Returning Claude optimization response')
      return optimizationResponse

    } catch (error) {
      console.error('Bedrock Claude optimization error:', error)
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
    let score = null; // Start with null instead of default 80
    const scorePatterns = [
      /Performance Assessment[:\s]*\*\*(\d+)\/100\*\*/i,  // "Performance Assessment: **35/100**"
      /\*\*(\d+)\/100\*\*/i,                              // "**35/100**"
      /Score[:\s]*(\d+)(?:\/100)?/i,
      /Rating[:\s]*(\d+)(?:\/100)?/i,
      /\*\*Score\*\*[:\s]*(\d+)(?:\/100)?/i,
      /\*\*Rating\*\*[:\s]*(\d+)(?:\/100)?/i,
      /Performance[:\s]+(\d+)(?:\/100)?/i,
      /Assessment[:\s]*(\d+)(?:\/100)?/i
    ];

    // Log the response to debug score extraction
    console.log('🔍 Parsing AI response for score. Preview:', aiResponse.substring(0, 500));

    for (const pattern of scorePatterns) {
      const match = aiResponse.match(pattern);
      if (match && match[1]) {
        score = parseInt(match[1], 10);
        console.log(`✅ Extracted Claude score using pattern "${pattern}": ${score}/100`);
        break;
      }
    }

    // Only use fallback if no score was found
    if (score === null) {
      score = 50; // Conservative fallback
      console.log('⚠️  No score found in Claude response, using fallback:', score);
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
        executionTime: expectedImprovement || 'See detailed Claude analysis',
        resourceUsage: 'Optimized resource utilization expected',
        scalability: 'Improved scalability with Claude recommendations'
      }
    };
  }

  private extractSections(text: string): Record<string, string> {
    const sections: Record<string, string> = {};
    
    // Define section patterns to look for
    const sectionPatterns = [
      { key: 'performance', patterns: ['## Performance Assessment', '### Performance Assessment', '**Performance Assessment**'] },
      { key: 'critical', patterns: ['## Critical Issues', '### Critical Issues', '**Critical Issues**'] },
      { key: 'recommendations', patterns: ['## Optimization Recommendations', '### Optimization Recommendations', '**Optimization Recommendations**'] },
      { key: 'rewrite', patterns: ['## Query Rewrite', '### Query Rewrite', '**Query Rewrite**'] },
      { key: 'business', patterns: ['## Business Impact', '### Business Impact', '**Business Impact**'] },
      { key: 'priority', patterns: ['## Implementation Priority', '### Implementation Priority', '**Implementation Priority**'] }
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
          id: 'fallback-claude-1',
          type: 'configuration',
          severity: 'medium',
          title: 'Claude AI Analysis Unavailable',
          description: 'Claude Sonnet 4 optimization service is temporarily unavailable. Please review the rule-based recommendations.',
          expectedImprovement: 'Use rule-based analysis',
          businessImpact: 'Manual review recommended',
          implementationEffort: 'low',
          riskLevel: 'low',
          confidence: 50,
          reasoning: 'Fallback recommendation due to Claude AI service unavailability'
        }
      ],
      performanceScore: 50,
      summary: 'Claude AI analysis service is currently unavailable. Please use rule-based recommendations.',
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
      console.error('Bedrock Claude connection test failed:', error)
      return false
    }
  }
}

// Create and export singleton instance
export const bedrockClaudeOptimizer = new BedrockClaudeOptimizer()

export { BedrockClaudeOptimizer }
export default BedrockClaudeOptimizer
