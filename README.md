# MySQL Aurora Monitoring Dashboard

A production-ready monitoring dashboard for MySQL Aurora databases deployed on Amazon EKS, featuring real-time metrics, query analysis, and index optimization.

## Features

- 🔍 **Real-time CloudWatch Metrics** - Monitor CPU, memory, connections, and I/O across Aurora instances
- 🐌 **Slow Query Analysis** - Identify and optimize queries with Performance Insights integration
- 📊 **Index Management** - Find unused indexes, duplicates, and get optimization recommendations
- 💾 **S3 Data Export** - Manage Aurora snapshot exports and cross-account access
- 🔐 **Auth0 Integration** - Secure RBAC authentication and user management
- ⚡ **Production-Ready** - Error boundaries, rate limiting, caching, and comprehensive logging

## Quick Start

### Prerequisites

- Node.js 18+ and npm/pnpm
- AWS account with RDS Aurora, CloudWatch access
- MySQL Aurora cluster deployed on Amazon EKS
- (Optional) OpenSearch cluster for index usage analytics
- (Optional) Auth0 account for authentication

### Installation

1. **Clone and install dependencies**:
   ```bash
   git clone <repository-url>
   cd mysql-monitoring-dashboard
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` with your configuration:
   ```env
   # AWS Configuration
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your_access_key_here
   AWS_SECRET_ACCESS_KEY=your_secret_key_here
   
   # RDS Configuration
   RDS_INSTANCE_IDENTIFIER=your-aurora-instance-id
   DATABASE_URL=mysql://username:password@host:3306/database
   
   # Optional: OpenSearch for index analytics
   OPENSEARCH_ENDPOINT=https://your-domain.region.es.amazonaws.com
   OPENSEARCH_USERNAME=your_username
   OPENSEARCH_PASSWORD=your_password
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Access the dashboard**:
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Deployment

### Environment Setup

1. **AWS IAM Permissions** - Ensure your AWS credentials have the following permissions:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "cloudwatch:GetMetricStatistics",
           "cloudwatch:ListMetrics",
           "rds:DescribeDBInstances",
           "rds:DescribeDBLogFiles",
           "rds:DownloadDBLogFilePortion",
           "pi:GetResourceMetrics",
           "pi:DescribeDimensionKeys"
         ],
         "Resource": "*"
       }
     ]
   }
   ```

2. **Aurora Configuration** - Enable slow query logging:
   ```sql
   SET GLOBAL slow_query_log = 'ON';
   SET GLOBAL long_query_time = 2;
   SET GLOBAL log_queries_not_using_indexes = 'ON';
   ```

3. **Performance Insights** - Enable Performance Insights for your Aurora cluster:
   ```bash
   aws rds modify-db-instance \
     --db-instance-identifier your-instance-id \
     --enable-performance-insights \
     --performance-insights-retention-period 7
   ```

### Kubernetes Deployment

1. **Build Docker image**:
   ```bash
   docker build -t mysql-monitoring-dashboard .
   ```

2. **Deploy to EKS**:
   ```bash
   kubectl apply -f k8s/
   ```

3. **Configure ingress and SSL**:
   - Set up ALB ingress controller
   - Configure ACM certificates
   - Update DNS records

### Production Features

#### Error Handling
- **Error Boundaries**: React components wrapped with error boundaries for graceful failure handling
- **API Error Responses**: Standardized error responses with proper HTTP status codes
- **Logging**: Comprehensive logging with structured JSON format

#### Security
- **Rate Limiting**: API endpoints protected with configurable rate limits
- **Security Headers**: CSP, XSS protection, and other security headers
- **Input Validation**: SQL injection and XSS protection
- **Auth0 Integration**: RBAC with role-based access control

#### Performance
- **Caching**: Intelligent caching for expensive CloudWatch and RDS queries
- **Connection Pooling**: Optimized database connection management
- **CDN Integration**: Static asset optimization

#### Monitoring
- **Health Checks**: `/api/health` endpoint for load balancer health checks
- **Metrics Export**: Prometheus-compatible metrics endpoint
- **Alerting**: Integration with Slack and PagerDuty

## API Endpoints

- `GET /api/metrics/cloudwatch` - CloudWatch metrics for Aurora instances
- `GET /api/metrics/slow-queries` - Slow query logs from RDS Performance Insights
- `GET /api/metrics/opensearch` - Index usage analytics from OpenSearch
- `GET /api/health` - Application health check
- `GET /api/metrics` - Prometheus metrics export

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `AWS_REGION` | AWS region for services | Yes |
| `AWS_ACCESS_KEY_ID` | AWS access key | Yes |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | Yes |
| `RDS_INSTANCE_IDENTIFIER` | Aurora instance identifier | Yes |
| `DATABASE_URL` | MySQL connection string | Yes |
| `OPENSEARCH_ENDPOINT` | OpenSearch cluster endpoint | No |
| `AUTH0_SECRET` | Auth0 application secret | No |
| `REDIS_URL` | Redis connection for caching | No |

### Rate Limiting

Configure rate limits in `lib/rate-limit.ts`:
- CloudWatch: 30 requests per 5 minutes
- Slow Queries: 20 requests per 10 minutes
- OpenSearch: 15 requests per 15 minutes

### Caching

Cache TTL configuration in `lib/cache.ts`:
- CloudWatch Metrics: 5 minutes
- Slow Queries: 2 minutes
- Index Analysis: 30 minutes

## Development

### Project Structure
```
├── app/                    # Next.js app router
│   ├── api/               # API routes
│   ├── aurora-metrics/    # CloudWatch metrics page
│   ├── query-analysis/    # Slow query analysis page
│   ├── index-analysis/    # Index optimization page
│   └── s3-exports/        # S3 export management page
├── components/            # React components
│   ├── ui/               # Shadcn UI components
│   └── error-boundary.tsx # Error handling
├── hooks/                 # React Query hooks
├── lib/                   # Utilities
│   ├── cache.ts          # Caching layer
│   ├── rate-limit.ts     # Rate limiting
│   └── logger.ts         # Logging utilities
└── public/               # Static assets
```

### Adding New Features

1. **New Metrics**: Add to `hooks/use-metrics.ts` and create API route
2. **New Dashboard Section**: Create page in `app/` directory
3. **New API Endpoint**: Add to `app/api/` with rate limiting and caching

## Troubleshooting

### Common Issues

1. **AWS Credentials**: Ensure proper IAM permissions and credentials
2. **RDS Connection**: Verify security groups and network access
3. **Slow Queries**: Enable slow query logging in Aurora parameters
4. **Performance Insights**: Enable PI and configure retention period

### Health Checks

Monitor application health:
```bash
curl http://localhost:3000/api/health
```

### Logs

Check application logs for debugging:
```bash
# Development
npm run dev

# Production (Docker)
docker logs mysql-monitoring-dashboard
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review AWS CloudWatch and RDS documentation
