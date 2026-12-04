import type { ReactNode } from 'react'
import heroArt from '@/assets/study-hero.webp'
import smallHeroArt from '@/assets/study-hero-small.webp'
import { Icon } from './icon'
import { StudyPreview } from './study-preview'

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
] as const

const questions = [
  {
    title: 'Which photos can I use?',
    answer: 'Start with clear JPEG, PNG, or WebP photos. You can use printed pages or handwriting. Keep the text well lit and fill the frame with the page.',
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
  return <a className="brand" href="#top"><span className="brand-icon"><Icon name="notebook" /></span>Notes to Questions</a>
}

export function LandingPage({ authControls }: { authControls: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="hero-surface" id="top">
        <div className="site-header wrap">
          <Brand />
          <nav className="site-nav" aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#sample">Sample quiz</a>
            <a href="#faq">FAQ</a>
          </nav>
          {authControls}
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="hero hero-surface" data-enter>
          <div className="hero-grid wrap">
            <div className="hero-copy">
              <h1>Your notes.<br /><span>Your next quiz.</span></h1>
              <p>Turn up to 5 pages of study notes into a practice quiz. Upload photos, check the transcript, and see where each answer came from.</p>
              <a className="button button-dark hero-action" href="#sample">Try a sample quiz <Icon name="arrow" /></a>
              <a className="pilot-link" href="#pilot">Invite-only college pilot <Icon name="upRight" /></a>
            </div>
            <div className="hero-art">
              <img
                src={heroArt}
                srcSet={smallHeroArt + ' 720w, ' + heroArt + ' 1380w'}
                sizes="(max-width: 528px) calc(100vw - 2rem), (max-width: 690px) 496px, (max-width: 1280px) 50vw, 640px"
                alt="A student photographs an open notebook beside an illustrated quiz sheet."
                width={1380}
                height={920}
                fetchPriority="high"
              />
            </div>
          </div>
        </section>

        <section className="workflow section-space" id="how-it-works">
          <div className="wrap workflow-grid">
            <div className="workflow-copy">
              <h2>From photos to practice.</h2>
              <p>Start with the notes you already have. Choose 10–30 questions and practice in the language of your notes.</p>
            </div>
            <ol className="workflow-steps">
              {steps.map((step) => (
                <li key={step.title}>
                  <span className="step-icon"><Icon name={step.icon} /></span>
                  <div><h3>{step.title}</h3><p>{step.description}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="demo section-space" id="sample">
          <div className="wrap demo-grid">
            <div className="demo-copy">
              <h2>Every answer<br className="wide-break" /> has a source.</h2>
              <p>Try two sample questions. After you answer, see an explanation and the excerpt from the notes that supports it.</p>
            </div>
            <StudyPreview />
          </div>
        </section>

        <section className="faq section-space" id="faq">
          <div className="wrap faq-grid">
            <h2>A few<br className="wide-break" /> questions.</h2>
            <div className="faq-list">
              {questions.map((question) => (
                <details key={question.title}>
                  <summary>{question.title}<span className="faq-icon"><Icon name="plus" /></span></summary>
                  <p>{question.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pilot" id="pilot">
          <div className="pilot-inner wrap">
            <div>
              <h2>Joining the pilot?</h2>
              <p>The first group is open by invitation to adult college students in the Philippines. If you have an invite, open the link in your email to get started.</p>
            </div>
            <a className="button button-outline" href="#sample">Explore the sample <Icon name="upRight" /></a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner wrap">
          <Brand />
          <nav aria-label="Footer navigation"><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a><a href="#pilot">Pilot access</a></nav>
        </div>
      </footer>
    </>
  )
}
