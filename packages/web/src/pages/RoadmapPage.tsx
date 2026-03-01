import { ArrowSquareOut, RocketLaunch, ChatCircleDots, Lightbulb } from '@phosphor-icons/react';

export default function RoadmapPage() {
  return (
    <div className="min-h-full flex items-center justify-center p-8">
      <div className="max-w-lg w-full text-center">
        {/* Icon */}
        <div className="mx-auto w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-8">
          <RocketLaunch className="h-10 w-10 text-amber-400" weight="duotone" />
        </div>

        {/* Heading */}
        <h1 className="text-3xl font-bold text-white mb-4">
          You're part of the Suitenote beta.
        </h1>

        {/* Description */}
        <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
          We're actively building and improving the platform, so you may notice unfinished areas.
        </p>

        {/* CTA */}
        <p className="text-foreground mb-6">
          Check the roadmap and share feedback here:
        </p>

        {/* Canny Link */}
        <a
          href="https://suitenote.canny.io/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-3 px-6 py-3 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-lg transition-colors"
        >
          <Lightbulb className="h-5 w-5" weight="fill" />
          View Roadmap & Give Feedback
          <ArrowSquareOut className="h-4 w-4" />
        </a>

        {/* Additional info */}
        <div className="mt-12 pt-8 border-t border-border">
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <ChatCircleDots className="h-4 w-4" />
            <span>Your feedback helps shape Suitenote</span>
          </div>
        </div>
      </div>
    </div>
  );
}
