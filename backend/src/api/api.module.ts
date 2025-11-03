import { Module } from '@nestjs/common';
import { ApiController } from './api.controller';
import { AuthModule } from '../auth/auth.module';
import { KeycloakModule } from '../keycloak/keycloak.module';

@Module({
    imports: [AuthModule, KeycloakModule],
    controllers: [ApiController],
})
export class ApiModule { }