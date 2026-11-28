import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { SafeIdentifierPipe } from '../../common/pipes/safe-identifier.pipe';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  registerEvent(@Body() dto: CreateEventDto) {
    return this.eventsService.registerEvent(dto);
  }

  @Get()
  findAll() {
    return this.eventsService.findAll();
  }

  @Get('source/:source')
  findBySource(@Param('source', SafeIdentifierPipe) source: string) {
    return this.eventsService.findBySource(source);
  }

  @Get('entity/:entity')
  findByEntity(@Param('entity', SafeIdentifierPipe) entity: string) {
    return this.eventsService.findByEntity(entity);
  }
}
