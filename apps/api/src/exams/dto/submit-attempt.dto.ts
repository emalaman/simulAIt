import { IsObject } from 'class-validator';

export class SubmitAttemptDto {
  /** Mapa { questionId: "A".."E" } com as respostas do usuário. */
  @IsObject()
  answers: Record<string, string>;
}
