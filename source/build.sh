#!/bin/sh
cd "$(dirname "$0")"
{
  head -1 english-gym-v1.html
  echo '<meta name="claude:search" content="A self-paced English practice app: flashcards with spaced repetition, quizzes, listening, pronunciation, a writing coach for emails, reports and applications, conversation practice with an AI partner, mistake review and level tests. It builds a daily plan and shows weekly progress. Also known as an English trainer or language learning app.">'
  sed -n '2,4p' english-gym-v1.html
  echo '<style>'
  sed -n '/<style>/,/<\/style>/p' english-gym-v1.html | sed '1d;$d'
  cat src/extra.css src/look.css
  echo '</style>'
  cat src/shell.html
  echo '<script>'
  cat src/i18n.js src/lang/hu.js src/content.js src/content2.js src/content3.js src/content4.js src/content5.js src/lang/hu-notes.js src/logic.js src/logic2.js src/logic3.js src/logic4.js src/logic5.js src/logic6.js src/store.js src/ai.js src/ui.js src/ui3.js src/ui4.js src/ui5.js src/ui6.js src/ui7.js src/ui2.js
  echo '</script>'
} > english-gym.html
