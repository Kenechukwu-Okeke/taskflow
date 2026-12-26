# Architecture

Status: the remote state backend and the dev network, security groups and IAM roles are deployed. Everything else is planned.

## Requirements
1. All AWS infrastructure is created by Terraform, from reusable modules.
2. Servers are configured by Ansible, run by Packer to build a machine image.
3. Traffic is spread across instances in two Availability Zones; failed instances are replaced.
4. The database is not reachable from the internet.
5. Dev and prod share modules and have separate state.
6. No SSH ingress; administration is through Session Manager.
7. Access follows least privilege.

## Diagram
```mermaid
flowchart TB
  U[Users] --> IGW[Internet Gateway]
  subgraph VPC["VPC 10.0.0.0/16 (us-east-1)"]
    subgraph PUB["Public subnets (AZ a, b)"]
      ALB[Application Load Balancer]
      NAT[NAT Gateway]
    end
    subgraph APP["Private app subnets (AZ a, b), Auto Scaling Group"]
      A[EC2: Nginx + Express]
      B[EC2: Nginx + Express]
    end
    subgraph DB["Private database subnets (AZ a, b)"]
      R[(RDS PostgreSQL)]
    end
  end
  IGW --> ALB
  ALB --> A & B
  A & B --> R
  A & B -. outbound .-> NAT
```

## Subnets
| Subnet | AZ | CIDR |
|---|---|---|
| Public A / B | us-east-1a / b | 10.0.1.0/24, 10.0.2.0/24 |
| Private app A / B | us-east-1a / b | 10.0.11.0/24, 10.0.12.0/24 |
| Private database A / B | us-east-1a / b | 10.0.21.0/24, 10.0.22.0/24 |

## Traffic rules
| From | To | Port |
|---|---|---|
| Internet | ALB | 443 (80 until a domain exists) |
| ALB | App instances | 80 (Nginx) |
| App instances | RDS | 5432 |

Express listens on port 5000 behind Nginx and is not exposed outside the instance.

## Decisions
| Decision | Reason | Trade-off |
|---|---|---|
| Nginx and API share one instance | Simpler and cheaper | Web and app tiers are logical, not separate compute |
| Ansible builds an AMI through Packer | Replacement instances start already configured | A change needs a new image and instance refresh |
| One NAT Gateway in dev, one per AZ in prod | Cost in dev, availability in prod | Dev loses outbound access if that AZ fails |
| S3 native state locking | No DynamoDB table to manage | Needs Terraform 1.10 or later |
| Health check does not query the database | A database outage must not replace healthy servers | Database health needs its own monitoring |

## Routing
| Route table | Subnets | Default route |
|---|---|---|
| public | Public A, B | Internet Gateway |
| app (one per zone) | Private app A, B | NAT Gateway (dev: one shared) |
| db | Private database A, B | None |

The VPC's default security group has all its rules removed.

## Identities
| Identity | Permissions |
|---|---|
| `taskflow-<env>-app` (app servers) | Session Manager; read secrets under `taskflow/<env>/`; write logs under `/taskflow/<env>/`; publish `CWAgent` metrics |
| `taskflow-<env>-packer` (image build instance) | Session Manager only |
| `Terraform_User` (runs Terraform and Packer) | `AdministratorAccess` |

Outbound from app servers is limited to HTTPS (443) and the database (5432).

## Terraform state
| Item | Value |
|---|---|
| Bucket | `taskflow-tfstate-2271f8a5` (versioned, encrypted, private, TLS only) |
| Keys | `three-tier/{bootstrap,dev,prod}/terraform.tfstate` |
| Locking | S3 native lockfile |
| Old versions | Expire after 90 days |

`terraform/bootstrap/` creates the bucket. It was first applied with local state, which was then migrated into the bucket. On a new account, remove `backend.tf`, apply, restore it and run `terraform init -migrate-state`.

## Known gaps
- Terraform runs as the IAM user `Terraform_User` with a long-lived access key. IAM Identity Center would give temporary credentials.
- `Terraform_User` has `AdministratorAccess`. Scoped plan and apply roles are planned with CI/CD (Phase 10).
- The AWS managed policy `AmazonSSMManagedInstanceCore` lets instances read any SSM parameter; no secrets are kept there.
- No HTTPS until a domain exists.

## Open items
- Domain for HTTPS (ACM).
- Monthly budget.
