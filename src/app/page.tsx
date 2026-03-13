"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { MeshGradient } from "@paper-design/shaders-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Quote, ArrowRight } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

// Collection of inspirational quotes
const quotes = [
  {
    text: "The only way to do great work is to love what you do.",
    author: "Steve Jobs",
  },
  {
    text: "Innovation distinguishes between a leader and a follower.",
    author: "Steve Jobs",
  },
  {
    text: "The future belongs to those who believe in the beauty of their dreams.",
    author: "Eleanor Roosevelt",
  },
  {
    text: "Success is not final, failure is not fatal: it is the courage to continue that counts.",
    author: "Winston Churchill",
  },
  {
    text: "The way to get started is to quit talking and begin doing.",
    author: "Walt Disney",
  },
  {
    text: "Don't be afraid to give up the good to go for the great.",
    author: "John D. Rockefeller",
  },
  {
    text: "The only limit to our realization of tomorrow will be our doubts of today.",
    author: "Franklin D. Roosevelt",
  },
  {
    text: "It is during our darkest moments that we must focus to see the light.",
    author: "Aristotle",
  },
  {
    text: "The greatest glory in living lies not in never falling, but in rising every time we fall.",
    author: "Nelson Mandela",
  },
  {
    text: "In the middle of difficulty lies opportunity.",
    author: "Albert Einstein",
  },
  {
    text: "The best time to plant a tree was 20 years ago. The second best time is now.",
    author: "Chinese Proverb",
  },
  {
    text: "You miss 100% of the shots you don't take.",
    author: "Wayne Gretzky",
  },
];

function QuoteBanner() {
  const [quote, setQuote] = React.useState<{
    text: string;
    author: string;
  } | null>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    // Select a random quote on mount
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    setQuote(randomQuote);

    // Trigger fade-in animation
    setTimeout(() => setIsVisible(true), 100);
  }, []);

  if (!quote) return null;

  return (
    <Card className="w-full max-w-4xl mx-auto border border-border/50 dark:border-border/30 shadow-xl backdrop-blur-md bg-card/85 dark:bg-card/85 transition-all duration-500 ring-1 ring-primary/5 dark:ring-primary/10">
      <CardContent className="p-8 md:p-10">
        <div
          className={`transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="shrink-0 mt-1">
              <Quote className="size-8 md:size-10 text-primary/60 dark:text-primary/70" />
            </div>
            <div className="flex-1 space-y-4">
              <p className="text-lg md:text-xl lg:text-2xl font-medium leading-relaxed text-foreground">
                {quote.text}
              </p>
              <div className="flex items-center gap-2 pt-2">
                <div className="h-px flex-1 bg-gradient-to-r from-primary/20 via-primary/40 to-transparent" />
                <p className="text-sm md:text-base font-semibold text-muted-foreground">
                  — {quote.author}
                </p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function LetsWorkButton() {
  const { setOpenMobile } = useSidebar();
  const isMobile = useIsMobile();

  if (!isMobile) return null;

  return (
    <div className="flex justify-center mt-6">
      <Button
        onClick={() => setOpenMobile(true)}
        size="lg"
        className="group px-8 py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 bg-primary hover:bg-primary/90 text-primary-foreground"
      >
        Let's Work
        <ArrowRight className="ml-2 size-5 transition-transform duration-300 group-hover:translate-x-1" />
      </Button>
    </div>
  );
}

export default function Page() {
  const { theme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  // Avoid hydration mismatch
  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Light mode colors
  const lightColors = [
    "hsl(36, 33%, 97%)",
    "hsl(44, 85%, 89%)",
    "hsl(44, 29%, 90%)",
  ];

  // Dark mode colors
  const darkColors = [
    "hsl(107, 1%, 27%)", // --background equivalent
    "hsl(107, 1%, 22%)", // --muted equivalent
    "hsl(95, 2%, 21%)", // --accent equivalent
  ];

  // Use resolvedTheme to handle system theme preference
  const isDark = mounted && (resolvedTheme === "dark" || theme === "dark");
  const colors = isDark ? darkColors : lightColors;

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-base font-medium">Home</h1>
          </div>
        </header>

        <main className="relative h-full overflow-hidden">
          <div className="absolute inset-0">
            <MeshGradient
              style={{ height: "100%", width: "100%" }}
              distortion={0.25}
              swirl={0.8}
              grainMixer={0}
              grainOverlay={0}
              speed={1}
              offsetX={0}
              colors={colors}
            />
          </div>

          <div className="relative z-10 h-full flex flex-col items-center justify-center px-4 md:px-8 py-8">
            <QuoteBanner />
            <LetsWorkButton />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
