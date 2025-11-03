/**
 * Frontend Hosting Construct
 * 
 * Deploys React dashboard to S3 + CloudFront
 * - S3 bucket for static files
 * - CloudFront distribution for CDN
 * - Automatic HTTPS
 */

import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import { Construct } from 'constructs';

export class FrontendConstruct extends Construct {
  public readonly bucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;
  public readonly url: string;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    // ========================================
    // S3 Bucket for Frontend
    // ========================================
    this.bucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: `order-fulfillment-dashboard-${cdk.Aws.ACCOUNT_ID}`,
      publicReadAccess: true, // Allow CloudFront to access
      blockPublicAccess: new s3.BlockPublicAccess({
        blockPublicAcls: false,
        blockPublicPolicy: false,
        ignorePublicAcls: false,
        restrictPublicBuckets: false,
      }),
      websiteIndexDocument: 'index.html',
      websiteErrorDocument: 'index.html', // SPA routing
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For dev - change to RETAIN in prod
      autoDeleteObjects: true, // For dev
    });

    // ========================================
    // CloudFront Distribution
    // ========================================
    this.distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(this.bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html', // SPA routing
          ttl: cdk.Duration.seconds(0),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.seconds(0),
        },
      ],
    });

    this.url = `https://${this.distribution.distributionDomainName}`;

    // ========================================
    // Deploy Frontend Files
    // ========================================
    new s3deploy.BucketDeployment(this, 'DeployFrontend', {
      sources: [s3deploy.Source.asset('./frontend/dist')],
      destinationBucket: this.bucket,
      distribution: this.distribution,
      distributionPaths: ['/*'], // Invalidate CloudFront cache
    });

    // ========================================
    // Outputs
    // ========================================
    new cdk.CfnOutput(this, 'FrontendURL', {
      value: this.url,
      description: 'Dashboard URL',
      exportName: 'DashboardURL',
    });

    new cdk.CfnOutput(this, 'CloudFrontDistributionId', {
      value: this.distribution.distributionId,
      description: 'CloudFront Distribution ID',
    });
  }
}

