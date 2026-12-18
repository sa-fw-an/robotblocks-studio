\version "2.24.0"

\header {
  title = "Triplets, dots and a tie"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \key c \major
  \time 4/4
  \tempo 4 = 90
  g'4 \tuplet 3/2 { a'8 a'8 a'8 } b'4. c''8 |
  g'2 |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "triplets" } { \clef "treble" \partOne }
  >>
  \layout { }
  \midi { }
}
