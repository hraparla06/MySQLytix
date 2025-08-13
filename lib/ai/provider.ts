import { AIProvider } from './types'
import { sagemakerOptimizer } from './sagemaker-optimizer'
import { bedrockClaudeOptimizer } from './bedrock-optimizer'

export function createAIProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER?.toLowerCase() || 'sagemaker'
  
  console.log('🤖 Creating AI provider:', provider)
  
  switch (provider) {
    case 'bedrock':
      console.log('✅ Using Bedrock Claude Sonnet 4 provider')
      return bedrockClaudeOptimizer
    case 'sagemaker':
    default:
      console.log('✅ Using SageMaker Qwen provider')
      return sagemakerOptimizer
  }
}

export const aiProvider = createAIProvider()
