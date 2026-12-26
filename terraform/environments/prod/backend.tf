terraform {
  backend "s3" {
    bucket       = "taskflow-tfstate-2271f8a5"
    key          = "three-tier/prod/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
