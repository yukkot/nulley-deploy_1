import { MongooseModuleOptions } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';


export const mongoConfig = (
  configService: ConfigService,
): MongooseModuleOptions => ({
  uri: configService.get<string>(
    'MONGO_URI',
    'mongodb://localhost:27017/research_imports',
  ),
});
