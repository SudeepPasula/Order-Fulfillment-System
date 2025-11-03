import * as cdk from 'aws-cdk-lib';
import * as elasticache from 'aws-cdk-lib/aws-elasticache';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';
import { config } from '../config';

export interface RedisConstructProps {
  vpc: ec2.IVpc;
  securityGroup: ec2.SecurityGroup;
  nodeType: string;
  numCacheNodes: number;
  engineVersion: string;
}

/**
 * ElastiCache Redis construct for order caching
 * 
 * Use Cases:
 * - Cache order status for fast lookups
 * - Reduce DynamoDB read load
 * - Store temporary payment validation state
 * - Session management for order processing
 * 
 * Architecture Pattern:
 * - Write-through cache: Write to cache and DynamoDB simultaneously
 * - Cache-aside: Check cache first, fallback to DynamoDB
 */
export class RedisConstruct extends Construct {
  public readonly cacheCluster: elasticache.CfnCacheCluster;
  public readonly cacheEndpoint: string;
  public readonly cachePort: number;

  constructor(scope: Construct, id: string, props: RedisConstructProps) {
    super(scope, id);

    // Create subnet group for Redis (must be in private subnets)
    const subnetGroup = new elasticache.CfnSubnetGroup(this, 'RedisSubnetGroup', {
      description: 'Subnet group for Order Fulfillment Redis cluster',
      subnetIds: props.vpc.privateSubnets.map(subnet => subnet.subnetId),
      cacheSubnetGroupName: 'order-fulfillment-redis-subnet-group',
    });

    // Create Redis cache cluster
    this.cacheCluster = new elasticache.CfnCacheCluster(this, 'RedisCluster', {
      engine: 'redis',
      cacheNodeType: props.nodeType,
      numCacheNodes: props.numCacheNodes,
      engineVersion: props.engineVersion,
      
      // Network configuration
      cacheSubnetGroupName: subnetGroup.cacheSubnetGroupName,
      vpcSecurityGroupIds: [props.securityGroup.securityGroupId],
      
      // Cluster configuration
      clusterName: 'order-fulfillment-redis',
      port: 6379,
      
      // High availability (optional - enable for production)
      // automaticFailoverEnabled: true, // Requires Multi-AZ
      // numCacheNodes: 2, // For Multi-AZ
      
      // Backup configuration (recommended for production)
      snapshotRetentionLimit: 5,
      snapshotWindow: '03:00-05:00', // UTC
      preferredMaintenanceWindow: 'sun:05:00-sun:07:00',
      
      // Auto minor version upgrades
      autoMinorVersionUpgrade: true,
      
      // Encryption (production best practice)
      // Note: Transit encryption disabled for demo (enable in production with auth token)
      transitEncryptionEnabled: false,
    });

    // Add dependency on subnet group
    this.cacheCluster.addDependency(subnetGroup);

    // Get cache endpoint
    this.cacheEndpoint = this.cacheCluster.attrRedisEndpointAddress;
    this.cachePort = 6379;

    // Output cache endpoint
    new cdk.CfnOutput(this, 'RedisEndpoint', {
      value: this.cacheEndpoint,
      description: 'Redis Cache Endpoint',
      exportName: 'RedisCacheEndpoint',
    });

    new cdk.CfnOutput(this, 'RedisPort', {
      value: this.cachePort.toString(),
      description: 'Redis Cache Port',
      exportName: 'RedisCachePort',
    });

    // CloudWatch Alarms for Redis monitoring
    // Note: CloudWatch alarms for ElastiCache require manual creation or custom metrics
    // Add these in the console or extend this construct with custom metrics
  }

  /**
   * Get Redis connection string for Lambda environment variables
   */
  public getConnectionString(): string {
    return `redis://${this.cacheEndpoint}:${this.cachePort}`;
  }
}
