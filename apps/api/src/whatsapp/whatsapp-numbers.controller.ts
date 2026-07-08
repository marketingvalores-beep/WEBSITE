import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { WhatsappNumbersService } from './whatsapp-numbers.service';
import { ConnectNumberDto } from './dto/connect-number.dto';

@ApiTags('whatsapp-numbers')
@ApiBearerAuth()
@Controller('whatsapp-numbers')
export class WhatsappNumbersController {
  constructor(private readonly numbersService: WhatsappNumbersService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.numbersService.list(user.companyId);
  }

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  connect(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConnectNumberDto) {
    return this.numbersService.connect(user.companyId, dto);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.numbersService.remove(user.companyId, id);
  }
}
