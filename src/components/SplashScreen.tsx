import React, { useState, useEffect } from 'react';
import { Progress } from './ui/progress';
import { Gamepad2 } from 'lucide-react';

interface SplashScreenProps {
  onLoadingComplete: () => void;
}

export function SplashScreen({ onLoadingComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [loadingText, setLoadingText] = useState('Initializing...');

  const loadingMessages = [
    'Initializing...',
    'Loading Components...',
    'Setting up UI...',
    'Preparing Interface...',
    'Ready!'
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prevProgress) => {
        const newProgress = prevProgress + 20; // 5 steps, 20% each
        
        // Update loading text based on progress
        const messageIndex = Math.floor(newProgress / 20) - 1;
        if (messageIndex >= 0 && messageIndex < loadingMessages.length) {
          setLoadingText(loadingMessages[messageIndex]);
        }
        
        if (newProgress >= 100) {
          clearInterval(interval);
          // Add a small delay before transitioning to main app
          setTimeout(() => {
            onLoadingComplete();
          }, 500);
          return 100;
        }
        
        return newProgress;
      });
    }, 300); // Each step takes 300ms, total loading time ~1.5 seconds

    return () => clearInterval(interval);
  }, [onLoadingComplete, loadingMessages]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted to-accent flex items-center justify-center">
      <div className="text-center space-y-8 max-w-md mx-auto px-6">
        {/* Animated Logo */}
        <div className="relative">
          <div className="absolute inset-0 bg-primary/10 rounded-full blur-2xl animate-pulse"></div>
          <div className="relative bg-primary rounded-full p-8 inline-block animate-bounce">
            <Gamepad2 className="h-16 w-16 text-primary-foreground" />
          </div>
        </div>

        {/* App Title */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            Nintendo ROM Downloader
          </h1>
          <p className="text-muted-foreground">
            Your Ultimate Handheld Gaming Collection
          </p>
        </div>

        {/* Loading Progress */}
        <div className="space-y-4 w-full">
          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">{loadingText}</span>
              <span className="text-primary font-medium">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="w-full h-2" />
          </div>
        </div>

        {/* Platform Icons */}
        <div className="flex justify-center space-x-4 opacity-60">
          <div className="text-xs text-center space-y-1">
            <Gamepad2 className="h-6 w-6 mx-auto text-muted-foreground" />
            <span className="text-muted-foreground">GBA</span>
          </div>
          <div className="text-xs text-center space-y-1">
            <Gamepad2 className="h-6 w-6 mx-auto text-muted-foreground" />
            <span className="text-muted-foreground">DS</span>
          </div>
          <div className="text-xs text-center space-y-1">
            <Gamepad2 className="h-6 w-6 mx-auto text-muted-foreground" />
            <span className="text-muted-foreground">3DS</span>
          </div>
        </div>

        {/* Loading Dots Animation */}
        <div className="flex justify-center space-x-1">
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
        </div>
      </div>
    </div>
  );
}