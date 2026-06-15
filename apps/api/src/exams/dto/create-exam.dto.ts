import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { DIFFICULTIES, Difficulty } from '@simulait/shared';

export class CreateExamDto {
  @IsUUID()
  documentId: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  questionCount?: number;

  @IsOptional()
  @IsEnum(DIFFICULTIES)
  difficulty?: Difficulty;
}
