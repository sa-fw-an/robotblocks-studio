\version "2.24.0"

\header {
  title = "Two voices in B flat"
  tagline = "Made with RobotBlocks Studio"
}

partOne = {
  \key bes \major
  \time 3/4
  \tempo 4 = 100
  bes'4 c''8 d''8 ees''4 |
  f''2 r8 ees''8 |
  <d'' f''>2. |
  bes'4 |
  \bar "|."
}

partTwo = {
  \key bes \major
  \time 3/4
  bes,2. |
  ees2 f,4 |
  bes,2 f4 ~ |
  f4 |
  \bar "|."
}

\score {
  <<
    \new Staff \with { instrumentName = "Melody" } { \clef "treble" \partOne }
    \new Staff \with { instrumentName = "Bass" } { \clef "bass" \partTwo }
  >>
  \layout { }
  \midi { }
}
