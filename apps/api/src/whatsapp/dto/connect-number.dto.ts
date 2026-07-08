import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class ConnectNumberDto {
  @ApiProperty({ example: '109876543210' })
  @IsString()
  phoneNumberId: string;

  @ApiProperty({ example: '108765432109' })
  @IsString()
  wabaId: string;

  @ApiProperty({ example: '+54 9 11 1234-5678' })
  @IsString()
  displayPhoneNumber: string;

  @ApiProperty({ description: 'Permanent access token issued by Meta for this WABA' })
  @IsString()
  accessToken: string;
}
