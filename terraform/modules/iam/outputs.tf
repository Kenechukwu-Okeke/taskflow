output "app_instance_profile_name" {
  value = aws_iam_instance_profile.app.name
}

output "app_role_arn" {
  value = aws_iam_role.app.arn
}

output "packer_instance_profile_name" {
  value = aws_iam_instance_profile.packer.name
}
