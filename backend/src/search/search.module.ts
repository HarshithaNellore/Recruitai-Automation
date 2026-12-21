import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { PromptParserService } from './prompt-parser.service';
import { CandidateRankerService } from './candidate-ranker.service';
import { LlmScorerService } from './llm-scorer.service';


@Module({
  imports: [],
  controllers: [SearchController],
  providers: [SearchService, PromptParserService, CandidateRankerService, LlmScorerService],
})
export class SearchModule {}
