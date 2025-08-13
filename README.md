# MySQL Aurora Monitoring Dashboard with AI-Powered Query Optimization

A comprehensive Next.js web application that provides real-time monitoring and AI-powered optimization for MySQL/Aurora databases in AWS environments. Features cutting-edge AI integration with support for both AWS Bedrock (Claude Sonnet 4) and AWS SageMaker (Qwen2.5-Coder) for intelligent query optimization.

## 🚀 Key Features

- 🤖 **AI-Powered Query Optimization** - Advanced query analysis using AWS Bedrock with Claude Sonnet 4 (recommended) or AWS SageMaker with Qwen2.5-Coder
- 🎯 **Performance Scoring** - AI-generated performance scores (0-100) with detailed reasoning
- 🔍 **Real-time CloudWatch Metrics** - Monitor CPU, memory, connections, and I/O across Aurora instances
- 🐌 **Intelligent Slow Query Analysis** - AI-enhanced query analysis with optimization recommendations
- 📊 **Smart Index Management** - AI-suggested index optimizations and unused index detection
- 💾 **S3 Data Export** - Automated Aurora snapshot exports with lifecycle management
- 🔐 **Enterprise Authentication** - Auth0 integration with SSO and role-based access control
- ⚡ **Production-Ready Architecture** - TypeScript, error boundaries, rate limiting, and comprehensive logging

## 🤖 AI Query Optimization

### Dual AI Provider Support

This dashboard supports two AI providers for query optimization, with flexible switching via environment configuration:

#### **🌟 AWS Bedrock + Claude Sonnet 4 (Recommended)**
- **Superior Analysis Quality**: Claude Sonnet 4 provides more detailed and accurate query optimization recommendations
- **Managed Infrastructure**: No endpoint deployment required - uses global managed inference endpoints
- **Cross-Region Reliability**: Automatic failover across us-east-1, us-east-2, and us-west-2
- **Cost Efficiency**: Pay-per-use model without endpoint maintenance costs
- **Advanced Reasoning**: Superior business impact analysis and implementation prioritization

#### **AWS SageMaker + Qwen2.5-Coder**
- **Custom Deployment**: Full control over model deployment and scaling
- **Proven Reliability**: Established SageMaker infrastructure
- **Custom Tuning**: Ability to fine-tune models for specific use cases

### AI Capabilities (Both Providers)
- **Performance Scoring**: 0-100 performance scores with detailed reasoning
- **Optimization Recommendations**: Specific SQL commands and index suggestions
- **Risk Assessment**: Implementation effort and risk level analysis
- **Business Impact**: Translation of technical improvements to business value

### How It Works

1. **Query Input**: Submit any MySQL query for analysis
2. **AI Processing**: Provider processes query with execution context
3. **Smart Analysis**: AI examines EXPLAIN plans, schema, and usage patterns
4. **Actionable Recommendations**: Receive specific optimization suggestions with confidence scores

## Quick Start

### Prerequisites

- Node.js 18+ and npm/pnpm/yarn
- AWS account with CloudWatch and RDS access
- MySQL/Aurora database instance
- **For Bedrock (Recommended)**: AWS Bedrock access to Claude Sonnet 4 model
- **For SageMaker**: AWS SageMaker endpoint with Qwen2.5-Coder model deployed
- (Optional) Auth0 account for enterprise authentication

### Installation

1. **Clone and install dependencies**:
   ```bash
   git clone https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard.git
   cd mysql-monitoring-dashboard
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` with your configuration:
   
   **Option 1: AWS Bedrock + Claude Sonnet 4 (Recommended)**
   ```env
   # AWS Configuration (using AWS CLI profile - no hardcoded credentials)
   AWS_REGION=us-east-2
   AWS_PROFILE=default
   RDS_INSTANCE_IDENTIFIER=your-rds-cluster-identifier
   
   # MySQL/Aurora Database Configuration
   DATABASE_URL=mysql://username:password@host:port/database
   DB_HOST=localhost  # Use localhost when connecting through SSM tunnel
   DB_PORT=9499       # Local port for SSM tunnel (or 3306 for direct connection)
   DB_USER=your-username
   DB_PASSWORD=your-password
   DB_NAME=your-database-name
   
   # AWS Bedrock AI Configuration (Recommended)
   AI_PROVIDER=bedrock
   BEDROCK_MODEL_ID=us.anthropic.claude-sonnet-4-20250514-v1:0
   AI_MAX_TOKENS=2000
   AI_TEMPERATURE=0.7
   ENABLE_AI_RECOMMENDATIONS=true
   
   # Auth0 Configuration (Optional)
   AUTH0_SECRET=use-openssl-rand-hex-32-to-generate
   APP_BASE_URL=http://localhost:3000
   AUTH0_DOMAIN=https://your-auth0-domain.com
   AUTH0_CLIENT_ID=your-client-id
   AUTH0_CLIENT_SECRET=your-client-secret
   AUTH0_AUDIENCE=your-audience
   AUTH0_SCOPE=openid profile email read:shows
   
   # S3 Configuration
   S3_BUCKET_NAME=your-s3-bucket-name
   S3_REGION=us-east-2
   ```

   **Option 2: AWS SageMaker + Qwen2.5-Coder**
   ```env
   # AWS Configuration (using AWS CLI profile - no hardcoded credentials)
   AWS_REGION=us-east-2
   AWS_PROFILE=default
   RDS_INSTANCE_IDENTIFIER=your-rds-cluster-identifier
   
   # MySQL/Aurora Database Configuration
   DATABASE_URL=mysql://username:password@host:port/database
   DB_HOST=localhost
   DB_PORT=9499
   DB_USER=your-username
   DB_PASSWORD=your-password
   DB_NAME=your-database-name
   
   # AWS SageMaker AI Configuration
   AI_PROVIDER=sagemaker
   SAGEMAKER_ENDPOINT_NAME=jumpstart-dft-hf-llm-qwen2-5-coder-*
   AI_MODEL_NAME=qwen2.5-coder-7b-instruct
   AI_MAX_TOKENS=4096
   AI_TEMPERATURE=0.7
   ENABLE_AI_RECOMMENDATIONS=true
   
   # Auth0 Configuration (Optional)
   AUTH0_SECRET=use-openssl-rand-hex-32-to-generate
   APP_BASE_URL=http://localhost:3000
   AUTH0_DOMAIN=https://your-auth0-domain.com
   AUTH0_CLIENT_ID=your-client-id
   AUTH0_CLIENT_SECRET=your-client-secret
   AUTH0_AUDIENCE=your-audience
   AUTH0_SCOPE=openid profile email read:shows
   
   # S3 Configuration
   S3_BUCKET_NAME=your-s3-bucket-name
   S3_REGION=us-east-2
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Access the dashboard**:
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Deployment

### AWS Prerequisites

#### Option 1: Bedrock Setup (Recommended)

1. **Bedrock Model Access** - Enable Claude Sonnet 4 access:
   ```bash
   # In AWS Bedrock console:
   # 1. Go to Model access
   # 2. Request access to Claude Sonnet 4
   # 3. Use inference profile: us.anthropic.claude-sonnet-4-20250514-v1:0
   ```

#### Option 2: SageMaker Setup

1. **SageMaker Endpoint** - Deploy Qwen2.5-Coder model:
   ```bash
   # Use AWS SageMaker JumpStart to deploy Qwen2.5-Coder-7B-Instruct
   # Note the endpoint name for configuration
   ```

#### IAM Permissions (Both Options)

Ensure your AWS credentials/role have the following permissions:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "bedrock:InvokeModel",
           "sagemaker:InvokeEndpoint",
           "cloudwatch:GetMetricStatistics",
           "cloudwatch:ListMetrics",
           "rds:DescribeDBInstances",
           "rds:DescribeDBLogFiles",
           "rds:DownloadDBLogFilePortion",
           "pi:GetResourceMetrics",
           "pi:DescribeDimensionKeys",
           "s3:GetObject",
           "s3:PutObject",
           "s3:ListBucket"
         ],
         "Resource": "*"
       }
     ]
   }
   ```

3. **Aurora Configuration** - Enable slow query logging:
   ```sql
   SET GLOBAL slow_query_log = 'ON';
   SET GLOBAL long_query_time = 2;
   SET GLOBAL log_queries_not_using_indexes = 'ON';
   ```

4. **Performance Insights** - Enable Performance Insights for your Aurora cluster:
   ```bash
   aws rds modify-db-instance \
     --db-instance-identifier your-instance-id \
     --enable-performance-insights \
     --performance-insights-retention-period 7
   ```

### Next.js Deployment

#### Option 1: EC2 Deployment (Recommended)

1. **Create EC2 instance** with appropriate IAM role
2. **Install Node.js and dependencies**:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

3. **Deploy application**:
   ```bash
   git clone https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard.git
   cd mysql-monitoring-dashboard
   npm install
   npm run build
   npm start
   ```

4. **Configure process manager**:
   ```bash
   npm install -g pm2
   pm2 start ecosystem.config.js
   pm2 startup
   pm2 save
   ```

#### Option 2: Vercel Deployment

1. **Connect GitHub repository** to Vercel
2. **Configure environment variables** in Vercel dashboard
3. **Deploy automatically** on git push

#### Option 3: Docker Deployment

1. **Build Docker image**:
   ```bash
   docker build -t mysql-monitoring-dashboard .
   ```

2. **Run container**:
   ```bash
   docker run -p 3000:3000 --env-file .env.local mysql-monitoring-dashboard
   ```

### Production Features

#### AI Integration
- **Dual Provider Support**: AWS Bedrock (Claude Sonnet 4) and AWS SageMaker (Qwen2.5-Coder)
- **Provider Abstraction**: Easy switching via environment configuration
- **Intelligent Parsing**: Advanced response processing and recommendation extraction
- **Fallback Handling**: Graceful degradation when AI service is unavailable
- **Performance Monitoring**: AI response time tracking and optimization

#### Security
- **No Hardcoded Credentials**: Uses AWS CLI profiles and IAM roles
- **Auth0 Integration**: Enterprise SSO with role-based access control
- **Rate Limiting**: API endpoints protected with configurable rate limits
- **Security Headers**: CSP, XSS protection, and other security headers
- **Input Validation**: SQL injection and XSS protection

#### Performance & Reliability
- **Connection Pooling**: Optimized database connection management
- **Intelligent Caching**: Multi-layer caching for expensive operations
- **Error Boundaries**: React components wrapped for graceful failure handling
- **TypeScript**: Full type safety throughout the application
- **Comprehensive Logging**: Structured logging with performance monitoring

#### Monitoring & Observability
- **Health Checks**: `/api/health` and `/api/ai/sagemaker-optimization` endpoints
- **Performance Metrics**: AI response times and database query performance
- **Error Tracking**: Comprehensive error logging and monitoring

## API Endpoints

### AI Optimization
- `POST /api/ai/optimization` - AI-powered query optimization analysis (unified endpoint supporting both providers)
- `GET /api/ai/optimization` - AI service health check
- `POST /api/ai/sagemaker-optimization` - SageMaker-specific endpoint
- `GET /api/ai/sagemaker-optimization` - SageMaker service health check

### Monitoring & Metrics
- `GET /api/metrics/cloudwatch` - CloudWatch metrics for Aurora instances
- `GET /api/metrics/slow-queries` - Slow query logs from RDS Performance Insights
- `GET /api/metrics/opensearch` - Index usage analytics from OpenSearch

### Database Analysis
- `POST /api/explain-analysis` - Query EXPLAIN plan analysis
- `GET /api/query-optimization/test` - Test query optimization endpoints

### System Health
- `GET /api/health` - Application health check
- `GET /api/system/health` - Comprehensive system health status

### Exports & Data Management
- `GET /api/exports/list` - List S3 exports
- `POST /api/exports/start` - Start new export job
- `GET /api/exports/status/[id]` - Check export status

## Configuration

### Environment Variables

| Variable | Description | Required | Notes |
|----------|-------------|----------|-------|
| `AWS_REGION` | AWS region for services | Yes | e.g., us-east-2 |
| `AWS_PROFILE` | AWS CLI profile for authentication | Yes | e.g., default |
| `RDS_INSTANCE_IDENTIFIER` | RDS cluster identifier for CloudWatch metrics | Yes | Required for CloudWatch metrics |
| `AI_PROVIDER` | AI service provider | Yes | Set to 'bedrock' (recommended) or 'sagemaker' |
| `BEDROCK_MODEL_ID` | Bedrock model inference profile ID | For Bedrock | us.anthropic.claude-sonnet-4-20250514-v1:0 |
| `SAGEMAKER_ENDPOINT_NAME` | SageMaker endpoint for AI model | For SageMaker | For AI query optimization |
| `DATABASE_URL` | MySQL connection string | Yes | Full connection URL |
| `DB_HOST` | Database hostname | Yes | Use localhost for SSM tunnel |
| `DB_PORT` | Database port | Yes | 9499 for SSM tunnel, 3306 for direct |
| `DB_USER` | Database username | Yes | Database user credentials |
| `DB_PASSWORD` | Database password | Yes | Database password |
| `DB_NAME` | Database name | Yes | Target database for analysis |
| `AUTH0_SECRET` | Auth0 application secret (32-byte hex) | No | Use openssl rand -hex 32 |
| `APP_BASE_URL` | Application base URL | No | Required for Auth0 SDK v4+ |
| `AUTH0_DOMAIN` | Auth0 domain | No | Required for Auth0 SDK v4+ |
| `AUTH0_CLIENT_ID` | Auth0 client ID | No | Auth0 application client ID |
| `AUTH0_CLIENT_SECRET` | Auth0 client secret | No | Auth0 application secret |
| `AUTH0_AUDIENCE` | Auth0 API audience | No | API identifier |
| `AUTH0_SCOPE` | Auth0 scopes | No | Space-separated scopes |
| `S3_BUCKET_NAME` | S3 bucket for exports | No | For data export functionality |
| `S3_REGION` | S3 region | No | Should match AWS_REGION |
| `AI_MODEL_NAME` | AI model identifier | No | Model name for logging |
| `AI_MAX_TOKENS` | Max tokens for AI responses | No | 2000 for Bedrock, 4096 for SageMaker |
| `AI_TEMPERATURE` | AI model temperature | No | Default: 0.7 |
| `ENABLE_AI_RECOMMENDATIONS` | Enable AI features | No | true/false |

### AI Model Configuration

#### Option 1: Bedrock Configuration (Recommended)
```env
AI_PROVIDER=bedrock
BEDROCK_MODEL_ID=us.anthropic.claude-sonnet-4-20250514-v1:0
AI_MAX_TOKENS=2000
AI_TEMPERATURE=0.7
ENABLE_AI_RECOMMENDATIONS=true
```

**Bedrock Setup Requirements:**
1. **Model Access**: Request access to Claude Sonnet 4 in AWS Bedrock console
2. **Inference Profile**: Use the cross-region inference profile ID: `us.anthropic.claude-sonnet-4-20250514-v1:0`
3. **IAM Permissions**: Ensure `bedrock:InvokeModel` permission for your AWS profile/role
4. **Region Support**: Works in us-east-1, us-east-2, and us-west-2

#### Option 2: SageMaker Configuration
```env
AI_PROVIDER=sagemaker
SAGEMAKER_ENDPOINT_NAME=jumpstart-dft-hf-llm-qwen2-5-coder-*
AI_MODEL_NAME=qwen2.5-coder-7b-instruct
AI_MAX_TOKENS=4096
AI_TEMPERATURE=0.7
ENABLE_AI_RECOMMENDATIONS=true
```

**SageMaker Setup Requirements:**
1. **Endpoint Deployment**: Deploy Qwen2.5-Coder model via SageMaker JumpStart
2. **IAM Permissions**: Ensure `sagemaker:InvokeEndpoint` permission
3. **Endpoint Management**: Monitor and maintain endpoint scaling

### Rate Limiting

Configure rate limits in `lib/rate-limit.ts`:
- AI Optimization: 10 requests per 5 minutes
- CloudWatch: 30 requests per 5 minutes
- Slow Queries: 20 requests per 10 minutes

### Caching

Cache TTL configuration in `lib/cache.ts`:
- AI Responses: 10 minutes
- CloudWatch Metrics: 5 minutes
- Slow Queries: 2 minutes

## Development

### Technology Stack

- **Frontend**: Next.js 14 with App Router, TypeScript, Tailwind CSS
- **UI Components**: shadcn/ui component library
- **Backend**: Next.js API routes with Node.js
- **AI Integration**: AWS Bedrock (Claude Sonnet 4) + AWS SageMaker (Qwen2.5-Coder) with provider abstraction
- **Database**: MySQL/Aurora with connection pooling
- **Authentication**: Auth0 with enterprise SSO
- **Cloud Services**: AWS (Bedrock, SageMaker, CloudWatch, S3, RDS)
- **Deployment**: Vercel, EC2, or Docker

### Project Structure
```
├── app/                    # Next.js app router
│   ├── api/               # API routes
│   │   ├── ai/           # AI optimization endpoints
│   │   ├── metrics/      # Monitoring endpoints
│   │   ├── exports/      # S3 export management
│   │   └── health/       # Health check endpoints
│   ├── aurora-metrics/    # CloudWatch metrics page
│   ├── query-analysis/    # Query optimization page
│   ├── index-analysis/    # Index optimization page
│   └── s3-exports/        # S3 export management page
├── components/            # React components
│   ├── ui/               # shadcn UI components
│   ├── query-optimizer/  # AI optimization components
│   └── error-boundary.tsx # Error handling
├── hooks/                 # Custom React hooks
│   ├── use-ai-optimization.ts # AI integration hooks
│   ├── use-metrics.ts    # Monitoring hooks
│   └── use-exports.ts    # Export management hooks
├── lib/                   # Core utilities and services
│   ├── ai/               # AI integration services
│   │   ├── types.ts      # Shared AI types and interfaces
│   │   ├── bedrock-optimizer.ts # Bedrock Claude service
│   │   ├── sagemaker-optimizer.ts # Legacy SageMaker service
│   │   └── provider.ts   # AI provider factory
│   ├── cache.ts          # Caching layer
│   ├── rate-limit.ts     # Rate limiting
│   ├── mysql-connection.ts # Database connection
│   └── logger.ts         # Logging utilities
├── types/                 # TypeScript type definitions
└── public/               # Static assets
```

### Adding New Features

1. **New AI Capabilities**: Extend `lib/ai/sagemaker-optimizer.ts` with additional analysis
2. **New Metrics**: Add to `hooks/use-metrics.ts` and create corresponding API route
3. **New Dashboard Section**: Create page in `app/` directory with TypeScript
4. **New API Endpoint**: Add to `app/api/` with proper rate limiting and caching

### Local Development

1. **Prerequisites**: Ensure AWS CLI is configured with appropriate profile
2. **Environment Setup**: Copy `.env.example` to `.env.local` and configure
3. **Database Connection**: Set up SSH tunnel or direct connection to Aurora
4. **SageMaker Access**: Ensure your AWS profile has SageMaker invoke permissions

```bash
# Start development server
npm run dev

# Run with different environment
NODE_ENV=development npm run dev

# Check TypeScript
npm run type-check

# Run linting
npm run lint
```

## Troubleshooting

### Common Issues

1. **SageMaker Endpoint Issues**:
   - Verify endpoint name in environment variables
   - Check AWS credentials and SageMaker invoke permissions
   - Ensure endpoint is deployed and running

2. **AI Response Problems**:
   - Check AI service health: `GET /api/ai/sagemaker-optimization`
   - Verify model configuration and token limits
   - Review application logs for parsing errors

3. **Database Connection Issues**:
   - Verify DATABASE_URL format and credentials
   - Check security groups and network access
   - Ensure SSL/TLS configuration if required

4. **AWS Permissions**:
   - Verify IAM role/user has required permissions
   - Check AWS CLI profile configuration
   - Ensure SageMaker endpoint access

5. **Auth0 Integration Issues (JWEDecryptionFailed)**:
   - Use exact variable names: `APP_BASE_URL` and `AUTH0_DOMAIN` (not AUTH0_BASE_URL or AUTH0_ISSUER_BASE_URL)
   - Generate proper 32-byte hex secret: `openssl rand -hex 32`
   - Clear browser cookies for localhost:3000 after changing AUTH0_SECRET
   - Verify Auth0 SDK v4.9.0 compatibility

6. **CloudWatch Metrics Not Showing**:
   - Add missing `RDS_INSTANCE_IDENTIFIER` environment variable
   - Verify RDS cluster identifier matches your Aurora cluster
   - Check AWS credentials have CloudWatch read permissions

7. **Index Analysis Connection Errors**:
   - Ensure `DB_NAME` matches your actual database name
   - Verify database exists and user has access permissions
   - Check if using SSM tunnel: use `DB_HOST=localhost` and correct `DB_PORT`

8. **SSM Tunnel Connection**:
   - For SSM tunnel: `DB_HOST=localhost`, `DB_PORT=9499` (or your tunnel port)
   - For direct connection: `DB_HOST=your-rds-endpoint`, `DB_PORT=3306`
   - Ensure SSM tunnel is active when using localhost connection

### Environment Variable Checklist

If experiencing issues, verify these critical variables:

**For CloudWatch Metrics:**
- ✅ `AWS_REGION`
- ✅ `AWS_PROFILE` 
- ✅ `RDS_INSTANCE_IDENTIFIER` (must match RDS cluster ID)

**For Database Connection:**
- ✅ `DB_HOST` (localhost for SSM, endpoint for direct)
- ✅ `DB_PORT` (9499 for SSM, 3306 for direct)
- ✅ `DB_NAME` (actual database name, not cluster name)
- ✅ `DB_USER` and `DB_PASSWORD`

**For Auth0 (SDK v4.9.0):**
- ✅ `AUTH0_SECRET` (32-byte hex from `openssl rand -hex 32`)
- ✅ `APP_BASE_URL` (not AUTH0_BASE_URL)
- ✅ `AUTH0_DOMAIN` (not AUTH0_ISSUER_BASE_URL)
- ✅ `AUTH0_CLIENT_ID` and `AUTH0_CLIENT_SECRET`

### Health Checks

Monitor application and AI service health:
```bash
# Application health
curl http://localhost:3000/api/health

# AI service health (unified endpoint)
curl http://localhost:3000/api/ai/optimization

# SageMaker service health
curl http://localhost:3000/api/ai/sagemaker-optimization

# System health
curl http://localhost:3000/api/system/health
```

### Logs

Check application logs for debugging:
```bash
# Development
npm run dev

# Production (PM2)
pm2 logs mysql-monitoring-dashboard

# Production (Docker)
docker logs mysql-monitoring-dashboard

# Check specific service logs
tail -f logs/ai-optimization.log
tail -f logs/database-connections.log
```

### Performance Optimization

1. **AI Response Times**: Monitor AI provider performance (Bedrock or SageMaker)
2. **Database Queries**: Use connection pooling and query optimization
3. **Caching Strategy**: Implement appropriate TTL for different data types
4. **Memory Usage**: Monitor for memory leaks in long-running processes

## 🔄 AI Provider Comparison

### AWS Bedrock + Claude Sonnet 4 (Recommended)

**Advantages:**
- **Superior Analysis Quality**: More detailed and accurate recommendations
- **Managed Infrastructure**: No endpoint deployment or maintenance required
- **Cross-Region Reliability**: Automatic failover across multiple regions
- **Cost Efficiency**: Pay-per-use model without idle endpoint costs
- **Advanced Reasoning**: Better business impact analysis and prioritization

**Best For:** Production environments requiring high-quality analysis with minimal infrastructure management

### AWS SageMaker + Qwen2.5-Coder

**Advantages:**
- **Custom Control**: Full deployment and scaling control
- **Model Customization**: Ability to fine-tune for specific use cases
- **Proven Reliability**: Established SageMaker ecosystem
- **Custom Inference**: More control over inference parameters

**Best For:** Organizations needing custom model deployment or specific compliance requirements

### Switching Between Providers

You can easily switch between AI providers by changing the `AI_PROVIDER` environment variable:

```env
# Use Bedrock (recommended)
AI_PROVIDER=bedrock

# Use SageMaker
AI_PROVIDER=sagemaker
```

No code changes required - the provider abstraction handles the differences automatically.

## Contributing

We welcome contributions! Please follow these guidelines:

1. **Fork the repository** and create a feature branch
2. **Follow TypeScript best practices** and maintain type safety
3. **Add tests** for new features, especially AI integration components
4. **Update documentation** including API endpoints and configuration
5. **Test AI functionality** with various query types and edge cases
6. **Submit a pull request** with detailed description of changes

### Development Guidelines

- Use TypeScript strict mode
- Follow existing code patterns and naming conventions
- Add JSDoc comments for complex functions
- Test AI integration thoroughly with various query patterns
- Ensure proper error handling and fallback mechanisms

## Support

### Technical Support Resources
- **AWS SageMaker**: [Documentation](https://docs.aws.amazon.com/sagemaker/)
- **Next.js**: [Documentation](https://nextjs.org/docs)
- **Auth0**: [Documentation](https://auth0.com/docs)
- **MySQL Aurora**: [Documentation](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/)

---

*Built with ❤️ using Next.js, TypeScript, AWS SageMaker, and Qwen2.5-Coder for intelligent database optimization.*
