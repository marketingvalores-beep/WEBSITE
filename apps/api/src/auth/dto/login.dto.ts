import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'owner@acme.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'S3curePassword!' })
  @IsString()
  password: string;

  @ApiProperty({ required: false, description: 'Required only if 2FA is enabled for the user' })
  @IsOptional()
  @IsString()
  twoFactorToken?: string;
}
