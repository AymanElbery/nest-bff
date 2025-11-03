import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserSession } from '../interfaces/session.interface';

/**
 * Current User Decorator
 * Extracts user session from request object
 */
export const CurrentUser = createParamDecorator(
    (data: keyof UserSession | undefined, ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest();
        const user = request.user as UserSession;

        return data ? user?.[data] : user;
    },
);