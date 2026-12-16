declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export type ExpressUserId = string;
