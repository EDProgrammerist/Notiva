import type { ReactNode } from 'react'
import { Link } from 'react-router'
import heroArt from '@/assets/study-hero.webp'
import smallHeroArt from '@/assets/study-hero-small.webp'
import { HeroOrnaments, PhoneArt, QuizArt, Rays, TranscriptArt } from './art'
import { Icon } from './icon'
import { StudyPreview } from './study-preview'
import './landing.css'

const steps = [
  {
    title: 'Photograph your notes',
    description: 'Choose up to five clear photos of handwritten or printed pages, in reading order.',
    icon: 'camera',
  },
  {
    title: 'Review the text',
    description: 'Read the transcript and correct any words the app misread before making the quiz.',
    icon: 'edit',
  },
  {
    title: 'Practice your recall',
    description: 'Pick a question count and format, then check your answers and retake the quiz when you like.',
    icon: 'quiz',
  },
  {
    title: 'Retake anytime',
    description: 'Return to a saved quiz and see your past scores.',
    icon: 'retake',
  },
] as const

const studyFacts = [
  { figure: 'Up to 5', label: 'Photos per upload' },
  { figure: '10–30', label: 'Questions per quiz' },
  { figure: '1', label: 'Source excerpt per answer' },
  { figure: 'Anytime', label: 'Retake a saved quiz' },
]

const starterSteps = ['Create an account', 'Continue with Google or Facebook', 'Upload your first set of notes']

const questions = [
  {
    title: 'Which photos can I use?',
    answer: 'Use clear JPEG, PNG, WebP, HEIC, or HEIF photos of handwritten or printed pages. Keep the text well lit and fill the frame with the page.',
  },
  {
    title: 'What if my notes only cover a little material?',
    answer: 'The app can return fewer questions than you requested when there are at least 10 supported by your notes. If there is too little for 10, add more material and try again.',
  },
  {
    title: 'What happens to my photos?',
    answer: 'Photos go to Gemini for transcription. The app discards the original images after processing and saves the text so you can review it or make another quiz. Google may use free-tier submissions to improve its products, so use study notes without personal, sensitive, or confidential information.',
  },
]

function Brand() {
  return (
    <a className="brand font-display" href="#top">
      <img className="brand-icon" src="/notiva-logo.png" alt="" width={35} height={35} />
      Notiva
    </a>
  )
}

export function LandingPage({ authControls }: { authControls: ReactNode }) {
  return (
    <div className="landing">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="hero-surface" id="top">
        <div className="site-header wrap">
          <nav className="site-nav" aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#sample">Sample quiz</a>
            <a href="#faq">FAQ</a>
          </nav>
          <Brand />
          {authControls}
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="hero hero-surface">
          <HeroOrnaments />
          <div className="hero-grid wrap">
            <div className="hero-title">
              <Rays />
              <h1>Your notes.<br />Your <em className="accent-word accent">next quiz.</em></h1>
            </div>
            <div className="hero-copy">
              <p>Turn up to 5 pages of study notes into a practice quiz. Upload photos, check the transcript, and see where each answer came from.</p>
              <a className="button button-outline" href="#sample">Try a sample quiz <Icon name="upRight" /></a>
              <Link className="pilot-link" to="/sign-up">Create an account <Icon name="upRight" /></Link>
            </div>
            <div className="hero-art">
              <img
                src={heroArt}
                srcSet={smallHeroArt + ' 720w, ' + heroArt + ' 1380w'}
                sizes="(max-width: 680px) calc(100vw - 2rem), (max-width: 1100px) 73vw, 830px"
                alt="A student photographs an open notebook beside an illustrated quiz sheet."
                width={1380}
                height={920}
                fetchPriority="high"
              />
            </div>
          </div>
        </section>

        <dl className="study-facts wrap" aria-label="Quiz details">
          {studyFacts.map(({ figure, label }) => (
            <div key={label}><dt>{label}<span className="fact-divider" aria-hidden="true" data-decor="" /></dt><dd className="font-display tabular-nums">{figure}</dd></div>
          ))}
        </dl>

        <section className="workflow section-space" id="how-it-works">
          <div className="wrap workflow-grid">
            <TranscriptArt />
            <div className="workflow-copy">
              <h2>From photos to <em className="accent-word">practice.</em></h2>
              <p>Start with the notes you already have. Choose 10–30 questions and practice in the language of your notes.</p>
            </div>
          </div>
        </section>

        <section className="section-space" aria-labelledby="workflow-features-title">
          <div className="wrap">
            <ul className="workflow-steps">
              <li className="workflow-lead">
                <Rays />
                <h2 id="workflow-features-title">How it<br /> <em className="accent-word">works</em></h2>
                <a className="button button-amber" href="#sample">Try a sample quiz <Icon name="upRight" /></a>
              </li>
              {steps.map((step) => (
                <li key={step.title}>
                  <span className="step-icon"><span className="step-icon-disc" aria-hidden="true" data-decor="" /><Icon name={step.icon} /></span>
                  <div><h3>{step.title}</h3><p>{step.description}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="demo section-space" id="sample">
          <div className="wrap demo-grid">
            <div className="demo-copy">
              <h2>Every answer has a <em className="accent-word">source.</em></h2>
              <p>Try two sample questions. After you answer, see an explanation and the excerpt from the notes that supports it.</p>
            </div>
            <StudyPreview />
          </div>
        </section>

        <section className="get-started section-space" aria-labelledby="get-started-title">
          <div className="wrap get-started-grid">
            <div>
              <h2 id="get-started-title">Get <em className="accent-word">started</em></h2>
              <ol className="starter-steps">
                {starterSteps.map((step) => <li key={step}><span><Icon name="check" /></span>{step}</li>)}
              </ol>
            </div>
            <PhoneArt />
          </div>
        </section>

        <section className="faq section-space" id="faq">
          <div className="wrap faq-grid">
            <h2>A few<br /> <em className="accent-word">questions.</em></h2>
            <div className="faq-list">
              {questions.map((question) => (
                <details key={question.title}>
                  <summary>{question.title}<span className="faq-icon"><Icon name="plus" /><Icon name="minus" /></span></summary>
                  <p>{question.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pilot" id="pilot">
          <div className="pilot-inner wrap">
            <QuizArt />
            <div>
              <h2>Try it with your <em className="accent-word">own notes.</em></h2>
              <p>Create an account with Google or Facebook, then upload your first set of notes.</p>
              <Link className="button button-dark" to="/sign-up">Create an account <Icon name="upRight" /></Link>
            </div>
            <Rays />
            <svg className="hero-ink pilot-ink" viewBox="0 0 70 55" aria-hidden="true" data-decor=""><path d="M4 48c1-20 12-35 22-26 6 6 2 21-2 16-8-10-2-31 8-32 12-1 18 22 13 24-6 2-10-23-1-27 8-4 16 5 20 15" /></svg>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner wrap">
          <div><Brand /><p>Your notes. Your next quiz.</p></div>
          <nav aria-label="Footer navigation"><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a><a href="#pilot">Get started</a></nav>
        </div>
      </footer>
    </div>
  )
}
