import { ApiError } from '@/shared/api';

const ERROR_MESSAGES: Record<string, string> = {
  'Email is already verified': 'Email уже подтверждён.',
  'Invalid email or password': 'Неверный email или пароль',
  'Invalid or expired password reset token': 'Ссылка для сброса пароля недействительна или истекла.',
  'Invalid or expired refresh token': 'Сессия истекла. Войдите снова.',
  'Invalid or expired verification token': 'Ссылка подтверждения недействительна или истекла.',
  'Please wait before requesting another verification email':
    'Повторное письмо можно отправить не раньше чем через минуту.',
  'Too many requests': 'Слишком много запросов. Попробуйте позже.',
  'Too many verification emails requested, try again later': 'Слишком много запросов писем. Попробуйте позже.',
  Unauthorized: 'Требуется вход в аккаунт.',
  'User not found': 'Пользователь не найден.',
};

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const mapped = ERROR_MESSAGES[error.message];
    if (mapped !== undefined) {
      return mapped;
    }

    if (error.status >= 500) {
      return 'Сервис временно недоступен. Попробуйте позже.';
    }

    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Произошла ошибка. Попробуйте ещё раз.';
}
