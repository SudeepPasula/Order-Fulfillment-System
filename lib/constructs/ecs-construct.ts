import * as cdk from 'aws-cdk-lib';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as assets from 'aws-cdk-lib/aws-ecr-assets';
import { Construct } from 'constructs';
import { config } from '../config';

export interface ECSConstructProps {
  vpc: ec2.IVpc;
  securityGroup: ec2.SecurityGroup;
  orderQueue: sqs.Queue;
  cpu: number;
  memoryLimitMiB: number;
  desiredCount: number;
  orderGenerationIntervalSeconds: number;
}

/**
 * ECS Fargate construct for containerized order generator service
 * 
 * Architecture:
 * - Runs as Fargate task (serverless containers)
 * - Generates mock orders every 5-10 seconds
 * - Sends orders to SQS queue
 * - Auto-scales based on CPU/memory
 */
export class ECSConstruct extends Construct {
  public readonly cluster: ecs.Cluster;
  public readonly service: ecs.FargateService;
  public readonly taskDefinition: ecs.FargateTaskDefinition;

  constructor(scope: Construct, id: string, props: ECSConstructProps) {
    super(scope, id);

    // ==========================================
    // ECS CLUSTER
    // ==========================================
    this.cluster = new ecs.Cluster(this, 'OrderGeneratorCluster', {
      clusterName: 'OrderFulfillment-Cluster',
      vpc: props.vpc,
      
      // Enable Container Insights for enhanced monitoring
      containerInsights: true,
    });

    // ==========================================
    // TASK DEFINITION
    // ==========================================
    this.taskDefinition = new ecs.FargateTaskDefinition(this, 'OrderGeneratorTask', {
      family: 'OrderGenerator',
      cpu: props.cpu,
      memoryLimitMiB: props.memoryLimitMiB,
      
      // Task execution role (for pulling images and writing logs)
      executionRole: new iam.Role(this, 'TaskExecutionRole', {
        assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
        managedPolicies: [
          iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
        ],
      }),
      
      // Task role (for application permissions - SQS, CloudWatch)
      taskRole: new iam.Role(this, 'TaskRole', {
        assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
        description: 'Role for Order Generator task to send messages to SQS',
      }),
    });

    // Grant SQS permissions to task role
    // Need both SendMessage and GetQueueAttributes for health check
    props.orderQueue.grantSendMessages(this.taskDefinition.taskRole);
    props.orderQueue.grant(this.taskDefinition.taskRole, 'sqs:GetQueueAttributes', 'sqs:GetQueueUrl');

    // ==========================================
    // CONTAINER DEFINITION
    // ==========================================
    const container = this.taskDefinition.addContainer('OrderGeneratorContainer', {
      containerName: 'order-generator',
      
      // Use image from ECR or Docker Hub
      // For initial testing, we'll build locally and push to ECR
      // IMPORTANT: Build for linux/amd64 platform (required for Fargate)
      image: ecs.ContainerImage.fromAsset('ecs/order-generator', {
        platform: assets.Platform.LINUX_AMD64,
      }),
      
      // Command to run (explicitly set since CMD from Dockerfile may not carry through)
      command: ['python', 'app.py'],
      
      // Working directory (must match Dockerfile WORKDIR)
      workingDirectory: '/app',
      
      // Environment variables
      environment: {
        SQS_QUEUE_URL: props.orderQueue.queueUrl,
        ORDER_GENERATION_INTERVAL: props.orderGenerationIntervalSeconds.toString(),
        AWS_REGION: cdk.Stack.of(this).region,
        LOG_LEVEL: 'INFO',
      },
      
      // Logging configuration
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'order-generator',
        logRetention: logs.RetentionDays.ONE_WEEK,
      }),
      
      // Health check (optional - implement /health endpoint in app)
      // healthCheck: {
      //   command: ['CMD-SHELL', 'curl -f http://localhost:8080/health || exit 1'],
      //   interval: cdk.Duration.seconds(30),
      //   timeout: cdk.Duration.seconds(5),
      //   retries: 3,
      //   startPeriod: cdk.Duration.seconds(60),
      // },
    });

    // ==========================================
    // FARGATE SERVICE
    // ==========================================
    this.service = new ecs.FargateService(this, 'OrderGeneratorService', {
      serviceName: 'OrderGenerator-Service',
      cluster: this.cluster,
      taskDefinition: this.taskDefinition,
      desiredCount: props.desiredCount,
      
      // Network configuration
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, // Private subnet with NAT
      },
      securityGroups: [props.securityGroup],
      
      // Assign public IP (required for private subnets with NAT)
      assignPublicIp: false,
      
      // Deployment configuration
      minHealthyPercent: 50, // Allow 50% unhealthy during deployment
      maxHealthyPercent: 200, // Allow 200% during deployment
      
      // Circuit breaker for failed deployments
      circuitBreaker: {
        rollback: true,
      },
      
      // Enable ECS Exec for debugging (optional)
      enableExecuteCommand: true,
    });

    // ==========================================
    // AUTO SCALING (Optional - for production)
    // ==========================================
    const scaling = this.service.autoScaleTaskCount({
      minCapacity: 1,
      maxCapacity: 3,
    });

    // Scale based on CPU utilization
    scaling.scaleOnCpuUtilization('CpuScaling', {
      targetUtilizationPercent: 70,
      scaleInCooldown: cdk.Duration.seconds(60),
      scaleOutCooldown: cdk.Duration.seconds(60),
    });

    // Scale based on memory utilization
    scaling.scaleOnMemoryUtilization('MemoryScaling', {
      targetUtilizationPercent: 80,
      scaleInCooldown: cdk.Duration.seconds(60),
      scaleOutCooldown: cdk.Duration.seconds(60),
    });

    // ==========================================
    // CLOUDWATCH ALARMS
    // ==========================================
    // Alarm for service CPU utilization
    const cpuAlarm = new cdk.aws_cloudwatch.Alarm(this, 'ServiceCpuAlarm', {
      metric: this.service.metricCpuUtilization(),
      threshold: 85,
      evaluationPeriods: 2,
      alarmDescription: 'Alert when ECS service CPU is high',
      alarmName: 'OrderGenerator-HighCPU',
    });

    // Alarm for service memory utilization
    const memoryAlarm = new cdk.aws_cloudwatch.Alarm(this, 'ServiceMemoryAlarm', {
      metric: this.service.metricMemoryUtilization(),
      threshold: 85,
      evaluationPeriods: 2,
      alarmDescription: 'Alert when ECS service memory is high',
      alarmName: 'OrderGenerator-HighMemory',
    });

    // ==========================================
    // OUTPUTS
    // ==========================================
    new cdk.CfnOutput(this, 'ClusterName', {
      value: this.cluster.clusterName,
      description: 'ECS Cluster Name',
      exportName: 'OrderGeneratorClusterName',
    });

    new cdk.CfnOutput(this, 'ServiceName', {
      value: this.service.serviceName,
      description: 'ECS Service Name',
      exportName: 'OrderGeneratorServiceName',
    });

    new cdk.CfnOutput(this, 'TaskDefinitionArn', {
      value: this.taskDefinition.taskDefinitionArn,
      description: 'Task Definition ARN',
      exportName: 'OrderGeneratorTaskDefinitionArn',
    });
  }
}
