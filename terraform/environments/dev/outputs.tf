output "vpc_id" {
  value = module.networking.vpc_id
}

output "public_subnet_ids" {
  value = module.networking.public_subnet_ids
}

output "app_subnet_ids" {
  value = module.networking.app_subnet_ids
}

output "db_subnet_ids" {
  value = module.networking.db_subnet_ids
}

output "alb_security_group_id" {
  value = module.security.alb_security_group_id
}

output "app_security_group_id" {
  value = module.security.app_security_group_id
}

output "db_security_group_id" {
  value = module.security.db_security_group_id
}

output "app_instance_profile_name" {
  value = module.iam.app_instance_profile_name
}

output "app_role_arn" {
  value = module.iam.app_role_arn
}

output "packer_instance_profile_name" {
  value = module.iam.packer_instance_profile_name
}
