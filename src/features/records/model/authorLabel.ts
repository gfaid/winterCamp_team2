// 질문을 누가 담았는지 보여 주는 말
import type { Question } from '../api/questions';

export function authorLabel(
  question: Pick<Question, 'source' | 'authorId' | 'authorName'>,
  userId: string,
): string {
  if (question.source === 'ai') return 'AI가 제안했어요';
  if (question.authorId === userId) return '내가 담았어요';
  if (question.source === 'patient') return '본인이 담았어요';
  return question.authorName ? `${question.authorName}님이 담았어요` : '보호자가 담았어요';
}
