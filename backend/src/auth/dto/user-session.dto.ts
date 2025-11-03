import { IsString, IsEmail, IsArray, IsOptional, IsNumber } from 'class-validator';

export class UserSessionDto {
    @IsString()
    sessionId: string;

    @IsString()
    userId: string;

    @IsString()
    username: string;

    @IsEmail()
    email: string;

    @IsString()
    @IsOptional()
    firstName?: string;

    @IsString()
    @IsOptional()
    lastName?: string;

    @IsArray()
    @IsString({ each: true })
    roles: string[];

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    permissions?: string[];

    @IsNumber()
    accessTokenExpiresAt: number;

    @IsNumber()
    createdAt: number;

    @IsNumber()
    lastAccessedAt: number;
}

export class UserProfileDto {
    @IsString()
    userId: string;

    @IsString()
    username: string;

    @IsEmail()
    email: string;

    @IsString()
    @IsOptional()
    firstName?: string;

    @IsString()
    @IsOptional()
    lastName?: string;

    @IsArray()
    @IsString({ each: true })
    roles: string[];

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    permissions?: string[];
}