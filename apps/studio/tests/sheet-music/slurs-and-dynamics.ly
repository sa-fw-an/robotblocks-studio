\version "2.24.0"

\header {
  title = "Slurs, staccato and dynamics"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \key c \major
  \time 4/4
  \tempo 4 = 90
  c'8 ( d'8 e'8 f'8 ) g'4 \staccato g'4 \staccato |
  a'4-> g'4 c'4 \< d'4 |
  e'4 f'4 \! g'2 \ff |
  e'2 d'4 \> c'4 |
  b4 \! c'4 \mf |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "Marks" } { \clef "treble" \partOne }
  >>
  \layout { }
  \midi { }
}
