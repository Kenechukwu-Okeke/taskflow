# Roadmap and checklist

Project: TaskFlow on a highly available AWS three-tier architecture.
Tick a box only when the item has been done **and verified**. Record how in [WORKLOG.md](WORKLOG.md).

Order: a working dev path first (phases 0-7), then hardening (8-11). IAM is done inside the phase that needs it.

## Phase 0: Planning and setup
- [x] Requirements and architecture documented ([ARCHITECTURE.md](ARCHITECTURE.md))
- [x] Repository structure (`terraform/`, `packer/`, `ansible/`, `docs/`)
- [x] Tools: Terraform, AWS CLI, Ansible, Packer, Session Manager plugin, Git, Python, Node, jq
- [x] AWS access reviewed: keeping the `Terraform_User` access key (known gap)
- [ ] AWS budget and billing alert
- [ ] Project README updated

## Phase 1: Application readiness
- [x] `GET /health` (no database) and a separate database check route
- [x] Fix `PATCH /api/tasks/:id` passing the request body to the database
- [x] Prisma migrations committed (remove `prisma/migrations/` from `.gitignore`)
- [x] Remove or reconcile `database.sql` (disagrees with the Prisma schema)
- [x] Production build of frontend and backend (`npm run server` uses watch mode)
- [x] Verified locally against PostgreSQL
- [x] README "Real-time updates" claim corrected (no such mechanism in the code)

## Phase 2: Remote state
- [x] State bucket: versioning, encryption, public access block, ownership controls, TLS-only policy, `prevent_destroy`
- [x] Provider version pinned, `.terraform.lock.hcl` committed
- [x] Separate state keys for dev and prod
- [x] S3 native locking (`use_lockfile`), tested with two concurrent runs

## Phase 3: Networking
- [x] VPC `10.0.0.0/16`, 2 AZs, 6 subnets, Internet Gateway
- [x] NAT: one in dev, one per AZ in prod
- [x] Route tables; database subnets have no default route
- [x] Outputs and verification

## Phase 4: Security and IAM
- [x] Security groups: ALB -> app (80, Nginx) -> database (5432)
- [x] EC2 instance role: Session Manager, CloudWatch, read the app's secrets only
- [x] Packer build permissions
- [x] No SSH ingress anywhere

## Phase 5: Database and secrets
- [ ] RDS PostgreSQL, private, encrypted, subnet group
- [ ] Secrets in Secrets Manager (database credentials, `JWT_SECRET`), with rotation handled by the app
- [ ] Per-environment: Multi-AZ, deletion protection, final snapshot, backup retention

## Phase 6: Ansible and Packer
- [ ] Roles: `common`, `webserver`, `application`
- [ ] systemd service; secrets fetched at boot, never baked into the AMI
- [ ] Packer build in an explicit subnet over Session Manager (no open port 22)
- [ ] Idempotency: second run reports no changes
- [ ] Database migration step

## Phase 7: Load balancer and Auto Scaling
- [ ] ALB, target group, `/health` checks, HTTPS with ACM (needs a domain)
- [ ] Launch template (encrypted EBS, IMDSv2) and Auto Scaling Group, min 2
- [ ] Target-tracking scaling policy
- [ ] App works end to end through the ALB

## Phase 8: Monitoring and backups
- [ ] CloudWatch logs (app, Nginx, system), dashboard, alarms, SNS
- [ ] CloudTrail

## Phase 9: Production environment
- [ ] Prod from the same modules, separate state
- [ ] Dev/prod comparison documented

## Phase 10: CI/CD
- [ ] GitHub Actions with AWS OIDC, separate plan and apply roles
- [ ] fmt, validate, TFLint, Checkov/Trivy, secret scan, Ansible syntax and lint
- [ ] Production approval gate

## Phase 11: Failure testing and evidence
- [ ] Instance terminated and replaced
- [ ] Unhealthy target removed
- [ ] Public access to EC2 and RDS blocked
- [ ] RDS failover
- [ ] Backup restore
- [ ] Timed destroy and rebuild
- [ ] Test report, final diagram, final documentation
