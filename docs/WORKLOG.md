# Work log

One entry per action: what was done, why, and how it was checked. Source for the final documentation.

## 2026-12-25: Phase 0

- **Graphify installed** (`uv tool install graphifyy`, `graphify install`), version 0.9.133.
- **Knowledge graph built** for the app: 247 nodes, 394 edges, 16 clusters, in `graphify-out/` (not committed). `database.sql` is not in it (SQL parser not installed).
- **App reviewed.** It is Node/Express, React/Vite and Prisma/PostgreSQL. Found: no health route; `prisma/migrations/` is ignored; `database.sql` disagrees with the Prisma schema; `PATCH /api/tasks/:id` writes the raw request body; README claims real-time updates that the code does not have.
- **Folder structure created** for Terraform, Packer, Ansible, docs and workflows. Terraform and Packer ignore rules added to `.gitignore`.
- **AWS CLI checked:** works, region `us-east-1`, using a long-lived IAM user key (to review).
- **Documents created:** `ROADMAP.md`, `ARCHITECTURE.md`, this log, and `CLAUDE.md`.
- **Graph updated** (`graphify update .`): 274 nodes, 419 edges, 15 clusters. Code only; the new documents need `/graphify . --update`.
- **Ansible (core 2.19.15) and Packer 1.16.3 installed** for the user only; Packer checksum verified. Session Manager plugin still to install (needs sudo).
- **Session Manager plugin installed** (1.2.936.0), verified. AWS CLI still signs in as `Terraform_User`.

## 2026-12-25: Phase 1, application readiness

- **Health routes added:** `/health` (no database, for the load balancer) and `/health/db`.
- **Security fix:** `PATCH /api/tasks/:id` now validates the body and only moves a task to a list owned by the same user.
- **First Prisma migration** created (`prisma/migrations/`), no longer ignored by git.
- **Production build:** added `npm run build:server` and `npm start`.
- **Removed `database.sql`** (disagreed with the Prisma schema; still in git history).
- **README:** removed the real-time updates claim; setup now uses `prisma migrate dev`.
- **Verified** against PostgreSQL 16 in Docker with the built server: 11 of 11 checks passed (health with database up and down, partial updates, moving tasks, cross-user access, invalid input). Frontend and server builds succeeded. The browser UI was not tested.
- **Note for Phase 6:** `prisma` is a development dependency, so the image build or migration step must include it.
- **Found, not fixed (from reading code, not tested):** dragging a task to another list may not be saved, and reordering does not renumber the other tasks.

## 2026-12-26: Phase 2, remote state

- **Decision:** keep using the `Terraform_User` IAM user (recorded as a known gap).
- **State bucket created** with Terraform (`terraform/bootstrap/`): `taskflow-tfstate-2271f8a5`. The first apply was interrupted; the state and bucket were checked, and a second apply added the one missing resource (lifecycle rule).
- **Verified with the AWS CLI:** versioning enabled, AES256 encryption, all public access blocked, `BucketOwnerEnforced`, TLS-only policy, old versions expire after 90 days.
- **Bootstrap state migrated** into the bucket. `dev` and `prod` initialised with their own state keys.
- **Locking tested** with a temporary configuration: while one apply held the `.tflock` object, a second run failed with `Error acquiring the state lock`. Test objects deleted.

## 2026-12-26: Phase 3, networking (dev)

- **Module written:** `terraform/modules/networking` (VPC, 6 subnets, Internet Gateway, NAT, route tables, outputs; default security group emptied).
- **Applied to dev:** 24 resources, one NAT Gateway. A following plan showed no changes.
- **Routes verified with the AWS CLI:** public to the Internet Gateway, both app tables to the NAT Gateway, database table with local route only.
- **Outbound test:** a temporary `t3.micro` in a private app subnet reached the internet from the NAT Gateway's IP. Instance and its security group removed.
- **Not tested separately:** a public test instance (the NAT path already uses the public route to the Internet Gateway).
- **Running cost:** the NAT Gateway bills until destroyed (`terraform destroy` in `terraform/environments/dev`).

## 2026-12-26: Phase 4, security and IAM (dev)

- **Modules written:** `terraform/modules/security` (ALB, app, database security groups) and `terraform/modules/iam` (app and Packer build roles).
- **Applied to dev:** 16 resources. A following plan showed no changes.
- **Rules verified with the AWS CLI:** internet to ALB on 80, ALB to app on 80, app to database on 5432, app out on 443. No port 22.
- **Tested with a temporary instance** (app role, app security group, then removed): registered with Session Manager; may read dev secrets; prod secrets and EC2 listing denied; HTTPS out works; HTTP out blocked.
- **Found:** `Terraform_User` has `AdministratorAccess` (recorded as a known gap).
- **Still to test when they exist:** ALB to app, app to database, and blocked access from the internet (Phases 5 and 7).
