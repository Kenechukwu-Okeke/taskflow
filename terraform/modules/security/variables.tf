variable "project_name" {
  description = "Name used in resource names"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "vpc_id" {
  description = "VPC the security groups belong to"
  type        = string
}

variable "alb_ingress_ports" {
  description = "Ports the load balancer accepts from the internet. Add 443 once HTTPS exists."
  type        = set(string)
  default     = ["80"]
}

variable "app_port" {
  description = "Port Nginx listens on"
  type        = number
  default     = 80
}

variable "db_port" {
  description = "PostgreSQL port"
  type        = number
  default     = 5432
}
