output "instance_ip" {
  description = "Public Elastic IP of the EC2 instance"
  value       = aws_eip.onuswerewolf.public_ip
}

output "ssh_command" {
  description = "SSH command to connect to the server"
  value       = "ssh -i ~/.ssh/onuswerewolf.pem ec2-user@${aws_eip.onuswerewolf.public_ip}"
}

output "app_url" {
  description = "URL to access the app"
  value       = "http://${aws_eip.onuswerewolf.public_ip}"
}

output "health_check_url" {
  description = "Health check endpoint"
  value       = "http://${aws_eip.onuswerewolf.public_ip}/api/health"
}
