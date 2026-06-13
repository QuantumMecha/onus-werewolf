variable "aws_region" {
  description = "AWS region to deploy to"
  type        = string
  default     = "us-east-1"
}

variable "ami_id" {
  description = "Amazon Linux 2023 AMI ID for the region"
  type        = string
  default     = "ami-0c02fb55956c7d316" # Amazon Linux 2023, us-east-1
}

variable "public_key_path" {
  description = "Path to the SSH public key file"
  type        = string
  default     = "~/.ssh/onuswerewolf.pub"
}
