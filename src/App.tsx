import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  RotateCcw,
  ArrowRight,
  HelpCircle,
  Shuffle,
  Home,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Clock,
  Check,
} from 'lucide-react';
import { InteractiveClock } from './components/InteractiveClock';
import { sound16Bit } from './audio/sound16Bit';
import modeFreeClockImg from './assets/images/mode_free_clock_1798502153224.jpg';
import modeMorningSunImg from './assets/images/mode_morning_sun_1798502152562.jpg';
import modeAfternoonMoonImg from './assets/images/mode_afternoon_moon_1798502154859.jpg';
import modeQuizQuestionImg from './assets/images/mode_quiz_question_1798502154305.jpg';
import {
  ClockTime,
  GameMode,
  GameState,
  Period,
  createScrambledStart,
  formatDigital24,
  formatDigitalParts,
  formatTurkishReading,
  generateChallengeQueue,
  generateTwoDigitalChoices,
  getMismatchHint,
  getPeriodLabel,
  isSameClockTime,
  to24Hour,
} from './utils/clockMath';

const ROUND_LENGTH = 8;

type MenuOptionId = 'FREE' | 'CHALLENGE_OO' | 'CHALLENGE_OS' | 'QUIZ';

interface MenuOptionConfig {
  id: MenuOptionId;
  label: string;
  mode: GameMode;
  category?: Period;
  image: string;
  imageAlt: string;
  imageScaleClass: string;
  fallbackBg: string;
  selectedRingClass: string;
  selectedTextClass: string;
  selectedBarClass: string;
  selectedCheckBg: string;
  startBtnClass: string;
}

const MENU_OPTIONS: MenuOptionConfig[] = [
  {
    id: 'FREE',
    label: 'Serbest Saat Kur',
    mode: 'FREE',
    image: modeFreeClockImg,
    imageAlt: 'Serbest Saat Kur — Analog Saat Görseli',
    imageScaleClass: 'scale-[1.10]',
    fallbackBg: 'bg-gradient-to-br from-sky-400 to-blue-600',
    selectedRingClass: 'ring-blue-600 shadow-[0_18px_40px_rgba(37,99,235,0.34)]',
    selectedTextClass: 'text-blue-700',
    selectedBarClass: 'bg-blue-600',
    selectedCheckBg: 'bg-blue-600',
    startBtnClass: 'bg-blue-600 hover:bg-blue-700 text-white focus-visible:outline-blue-600',
  },
  {
    id: 'CHALLENGE_OO',
    label: 'Öğleden Önce Saatler',
    mode: 'CHALLENGE',
    category: 'OO',
    image: modeMorningSunImg,
    imageAlt: 'Öğleden Önce Saatler — Güneş Görseli',
    imageScaleClass: 'scale-[1.08]',
    fallbackBg: 'bg-gradient-to-br from-amber-300 to-orange-500',
    selectedRingClass: 'ring-amber-500 shadow-[0_18px_40px_rgba(245,158,11,0.38)]',
    selectedTextClass: 'text-amber-700',
    selectedBarClass: 'bg-amber-500',
    selectedCheckBg: 'bg-amber-500',
    startBtnClass: 'bg-amber-500 hover:bg-amber-600 text-slate-950 focus-visible:outline-amber-500',
  },
  {
    id: 'CHALLENGE_OS',
    label: 'Öğleden Sonra Saatler',
    mode: 'CHALLENGE',
    category: 'OS',
    image: modeAfternoonMoonImg,
    imageAlt: 'Öğleden Sonra Saatler — Hilal Görseli',
    imageScaleClass: 'scale-[1.07]',
    fallbackBg: 'bg-gradient-to-br from-indigo-900 to-slate-950',
    selectedRingClass: 'ring-indigo-600 shadow-[0_18px_40px_rgba(79,70,229,0.36)]',
    selectedTextClass: 'text-indigo-700',
    selectedBarClass: 'bg-indigo-600',
    selectedCheckBg: 'bg-indigo-600',
    startBtnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white focus-visible:outline-indigo-600',
  },
  {
    id: 'QUIZ',
    label: 'Doğru Saati Seç',
    mode: 'QUIZ',
    image: modeQuizQuestionImg,
    imageAlt: 'Doğru Saati Seç — Soru İşareti Görseli',
    imageScaleClass: 'scale-[1.08]',
    fallbackBg: 'bg-gradient-to-br from-emerald-500 to-teal-700',
    selectedRingClass: 'ring-emerald-600 shadow-[0_18px_40px_rgba(5,150,105,0.34)]',
    selectedTextClass: 'text-emerald-700',
    selectedBarClass: 'bg-emerald-600',
    selectedCheckBg: 'bg-emerald-600',
    startBtnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white focus-visible:outline-emerald-600',
  },
];

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('CHALLENGE');
  const [selectedMenuOption, setSelectedMenuOption] = useState<MenuOptionId>('FREE');
  const [isMuted, setIsMuted] = useState(false);

  // Active clock hands & period
  const [hour12, setHour12] = useState<number>(3);
  const [minute, setMinute] = useState<number>(15);
  const [period, setPeriod] = useState<Period>('OO');

  // Show outer 05..55 minute helpers
  const [showMinuteHelpers, setShowMinuteHelpers] = useState<boolean>(true);

  // Challenge mode state (split into Öğleden Önce / Öğleden Sonra categories)
  const [challengeCategory, setChallengeCategory] = useState<Period>('OO');
  const [queue, setQueue] = useState<ClockTime[]>(() =>
    generateChallengeQueue(ROUND_LENGTH, 'OO')
  );
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [attemptsOnCurrent, setAttemptsOnCurrent] = useState<number>(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [showHintText, setShowHintText] = useState<boolean>(false);

  // Quiz mode (2 digital options for shown analog clock)
  const [quizChoices, setQuizChoices] = useState<[ClockTime, ClockTime]>(() =>
    generateTwoDigitalChoices({ hour12: 3, minute: 15, period: 'OO' })
  );
  const [selectedChoiceIndex, setSelectedChoiceIndex] = useState<number | null>(null);

  // Rotating menu music state
  const [menuTrackName, setMenuTrackName] = useState<string>(() =>
    sound16Bit.getCurrentTrackName()
  );

  useEffect(() => {
    const unsubscribe = sound16Bit.onTrackChange((name) => {
      setMenuTrackName(name);
    });
    return () => {
      unsubscribe();
      sound16Bit.stopMenuMusic();
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'TITLE_MENU') {
      sound16Bit.stopMenuMusic();
      return;
    }

    if (!sound16Bit.isMenuMusicPlaying()) {
      setMenuTrackName(sound16Bit.startMenuMusic(false));
    }
  }, [gameState]);

  const currentTarget = queue[questionIndex] ?? queue[0];

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      sound16Bit.setMuted(next);
      if (!next) {
        sound16Bit.playButtonClick();
      }
      return next;
    });
  }, []);

  const goToMainMenu = useCallback(() => {
    sound16Bit.playButtonClick();
    setGameState('TITLE_MENU');
    setMenuTrackName(sound16Bit.startMenuMusic(true));
  }, []);

  const handleTitleMenuClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      if (isMuted) return;
      const shouldAdvance = sound16Bit.isMenuMusicPlaying();
      setMenuTrackName(sound16Bit.startMenuMusic(shouldAdvance));
    },
    [isMuted]
  );

  const startMode = useCallback(
    (selectedMode: GameMode, categoryOverride?: Period) => {
      sound16Bit.stopMenuMusic();
      sound16Bit.playStartGame();
      setMode(selectedMode);
      setGameState('PLAYING');
      setFeedback('idle');
      setFeedbackMessage('');
      setShowHintText(false);
      setSelectedChoiceIndex(null);

      if (selectedMode === 'CHALLENGE') {
        const activeCategory = categoryOverride ?? challengeCategory;
        setChallengeCategory(activeCategory);
        setSelectedMenuOption(activeCategory === 'OO' ? 'CHALLENGE_OO' : 'CHALLENGE_OS');
        const freshQueue = generateChallengeQueue(ROUND_LENGTH, activeCategory);
        const startPos = createScrambledStart(freshQueue[0], true);
        setQueue(freshQueue);
        setQuestionIndex(0);
        setScore(0);
        setCorrectCount(0);
        setStreak(0);
        setBestStreak(0);
        setAttemptsOnCurrent(0);
        setHour12(startPos.hour12);
        setMinute(startPos.minute);
        setPeriod(startPos.period);
      } else if (selectedMode === 'QUIZ') {
        setSelectedMenuOption('QUIZ');
        const freshQueue = generateChallengeQueue(ROUND_LENGTH);
        const firstTarget = freshQueue[0];
        setQueue(freshQueue);
        setQuestionIndex(0);
        setScore(0);
        setCorrectCount(0);
        setStreak(0);
        setBestStreak(0);
        setAttemptsOnCurrent(0);
        setHour12(firstTarget.hour12);
        setMinute(firstTarget.minute);
        setPeriod(firstTarget.period);
        setQuizChoices(generateTwoDigitalChoices(firstTarget));
      } else {
        setSelectedMenuOption('FREE');
        setHour12(9);
        setMinute(15);
        setPeriod('OO');
      }
    },
    [challengeCategory]
  );

  const activeMenuOption =
    MENU_OPTIONS.find((opt) => opt.id === selectedMenuOption) ?? MENU_OPTIONS[0];

  const handleMenuOptionClick = useCallback(
    (option: MenuOptionConfig) => {
      if (selectedMenuOption === option.id) {
        startMode(option.mode, option.category);
        return;
      }
      sound16Bit.playButtonClick();
      setSelectedMenuOption(option.id);
      if (!isMuted && !sound16Bit.isMenuMusicPlaying()) {
        setMenuTrackName(sound16Bit.startMenuMusic(false));
      }
    },
    [selectedMenuOption, startMode, isMuted]
  );

  const handleSelectChallengeCategory = useCallback((nextCategory: Period) => {
    sound16Bit.playPeriodSwitch(nextCategory === 'OS');
    setChallengeCategory(nextCategory);
    const freshQueue = generateChallengeQueue(ROUND_LENGTH, nextCategory);
    const startPos = createScrambledStart(freshQueue[0], true);
    setQueue(freshQueue);
    setQuestionIndex(0);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setAttemptsOnCurrent(0);
    setFeedback('idle');
    setFeedbackMessage('');
    setShowHintText(false);
    setHour12(startPos.hour12);
    setMinute(startPos.minute);
    setPeriod(startPos.period);
  }, []);

  const handleClockChange = useCallback(
    (nextHour12: number, nextMinute: number) => {
      setHour12(nextHour12);
      setMinute(nextMinute);
      if (feedback === 'wrong') {
        setFeedback('idle');
        setFeedbackMessage('');
      }
    },
    [feedback]
  );

  const handlePeriodSelect = useCallback(
    (nextPeriod: Period) => {
      if (nextPeriod === period) return;
      sound16Bit.playPeriodSwitch(nextPeriod === 'OS');
      setPeriod(nextPeriod);
      if (feedback === 'wrong') {
        setFeedback('idle');
        setFeedbackMessage('');
      }
    },
    [period, feedback]
  );

  const stepMinute = useCallback(
    (delta: number) => {
      let nextMin = minute + delta;
      let nextHr = hour12;
      if (nextMin >= 60) {
        nextMin -= 60;
        nextHr = nextHr === 12 ? 1 : nextHr + 1;
      } else if (nextMin < 0) {
        nextMin += 60;
        nextHr = nextHr === 1 ? 12 : nextHr - 1;
      }
      sound16Bit.playMinuteTick(nextMin);
      handleClockChange(nextHr, nextMin);
    },
    [hour12, minute, handleClockChange]
  );

  const stepHour = useCallback(
    (delta: number) => {
      const nextHr = (((hour12 - 1 + delta) % 12) + 12) % 12 + 1;
      sound16Bit.playHourTick(nextHr);
      handleClockChange(nextHr, minute);
    },
    [hour12, minute, handleClockChange]
  );

  const handleRandomFreeClock = useCallback(() => {
    const randHr = Math.floor(Math.random() * 12) + 1;
    const randMin = Math.floor(Math.random() * 12) * 5;
    const randPeriod: Period = Math.random() < 0.5 ? 'OO' : 'OS';
    sound16Bit.playMinuteTick(randMin);
    setHour12(randHr);
    setMinute(randMin);
    setPeriod(randPeriod);
  }, []);

  const handleNextQuestion = useCallback(() => {
    sound16Bit.playButtonClick();
    if (questionIndex + 1 >= queue.length) {
      sound16Bit.playRoundVictory();
      setGameState('ROUND_SUMMARY');
      return;
    }
    const nextIdx = questionIndex + 1;
    const nextTarget = queue[nextIdx];
    setQuestionIndex(nextIdx);
    setAttemptsOnCurrent(0);
    setFeedback('idle');
    setFeedbackMessage('');
    setShowHintText(false);
    setSelectedChoiceIndex(null);

    if (mode === 'QUIZ') {
      setHour12(nextTarget.hour12);
      setMinute(nextTarget.minute);
      setPeriod(nextTarget.period);
      setQuizChoices(generateTwoDigitalChoices(nextTarget));
    } else {
      const nextStart = createScrambledStart(nextTarget, true);
      setHour12(nextStart.hour12);
      setMinute(nextStart.minute);
      setPeriod(nextStart.period);
    }
  }, [questionIndex, queue, mode]);

  const handleQuizChoice = useCallback(
    (choiceIdx: number) => {
      if (mode !== 'QUIZ' || feedback === 'correct') return;
      const chosen = quizChoices[choiceIdx];
      if (!chosen) return;
      setSelectedChoiceIndex(choiceIdx);

      if (isSameClockTime(chosen, currentTarget)) {
        sound16Bit.playCorrectFanfare();
        const earned = attemptsOnCurrent === 0 ? 10 : 5;
        const nextStreak = streak + 1;
        setScore((prev) => prev + earned);
        setCorrectCount((prev) => prev + 1);
        setStreak(nextStreak);
        setBestStreak((prev) => Math.max(prev, nextStreak));
        setFeedback('correct');
        setFeedbackMessage(
          `Doğru! Saat ${formatDigital24(currentTarget)} (${formatTurkishReading(currentTarget)})`
        );
      } else {
        sound16Bit.playWrongHint();
        setAttemptsOnCurrent((prev) => prev + 1);
        setStreak(0);
        setFeedback('wrong');
        setFeedbackMessage(
          'Bu saat doğru değil. Akrebi (kırmızı), yelkovanı (mavi) ve zaman dilimini tekrar incele!'
        );
      }
    },
    [mode, feedback, quizChoices, currentTarget, attemptsOnCurrent, streak]
  );

  const handleCheckAnswer = useCallback(() => {
    if (mode !== 'CHALLENGE') return;

    if (feedback === 'correct') {
      handleNextQuestion();
      return;
    }

    const currentTime: ClockTime = { hour12, minute, period };
    if (isSameClockTime(currentTime, currentTarget)) {
      sound16Bit.playCorrectFanfare();
      const earned = attemptsOnCurrent === 0 ? 10 : 5;
      const nextStreak = streak + 1;
      setScore((prev) => prev + earned);
      setCorrectCount((prev) => prev + 1);
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setFeedback('correct');
      setFeedbackMessage(
        `Doğru! Saat ${formatDigital24(currentTarget)} (${formatTurkishReading(currentTarget)})`
      );
    } else {
      sound16Bit.playWrongHint();
      setAttemptsOnCurrent((prev) => prev + 1);
      setStreak(0);
      setFeedback('wrong');
      setFeedbackMessage(getMismatchHint(currentTime, currentTarget));
    }
  }, [
    mode,
    feedback,
    handleNextQuestion,
    hour12,
    minute,
    period,
    currentTarget,
    attemptsOnCurrent,
    streak,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        return;
      }

      if (gameState === 'TITLE_MENU') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const idx = MENU_OPTIONS.findIndex((o) => o.id === selectedMenuOption);
          const nextOpt = MENU_OPTIONS[(idx + 1) % MENU_OPTIONS.length];
          sound16Bit.playButtonClick();
          setSelectedMenuOption(nextOpt.id);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const idx = MENU_OPTIONS.findIndex((o) => o.id === selectedMenuOption);
          const prevOpt = MENU_OPTIONS[(idx - 1 + MENU_OPTIONS.length) % MENU_OPTIONS.length];
          sound16Bit.playButtonClick();
          setSelectedMenuOption(prevOpt.id);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startMode(activeMenuOption.mode, activeMenuOption.category);
        }
        return;
      }

      if (gameState === 'ROUND_SUMMARY') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startMode(mode === 'QUIZ' ? 'QUIZ' : 'CHALLENGE');
        }
        return;
      }

      if (gameState === 'PLAYING') {
        if (mode === 'QUIZ') {
          if (e.key === 'Enter' && feedback === 'correct') {
            e.preventDefault();
            handleNextQuestion();
          } else if (e.key === '1') {
            e.preventDefault();
            handleQuizChoice(0);
          } else if (e.key === '2') {
            e.preventDefault();
            handleQuizChoice(1);
          }
          return;
        }

        if (e.key === 'Enter' && mode === 'CHALLENGE') {
          e.preventDefault();
          handleCheckAnswer();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepMinute(5);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepMinute(-5);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          stepHour(1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          stepHour(-1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    mode,
    feedback,
    selectedMenuOption,
    activeMenuOption,
    toggleMute,
    startMode,
    handleCheckAnswer,
    handleNextQuestion,
    handleQuizChoice,
    stepMinute,
    stepHour,
  ]);

  const currentClock: ClockTime = { hour12, minute, period };
  const currentDigital = formatDigitalParts(currentClock);
  const targetDigital = formatDigitalParts(currentTarget);
  const currentHour24 = to24Hour(hour12, period);
  const isPM = period === 'OS';
  const isNight = gameState === 'PLAYING' && isPM && currentHour24 >= 18;
  const showSun = gameState === 'PLAYING' && !isNight;

  // Ambient sky canvas tint: morning sun, warm afternoon sun, or dark night (>= 18:00)
  const canvasTheme = isNight
    ? 'bg-[#0B1220] text-slate-100'
    : feedback === 'correct' && gameState === 'PLAYING'
      ? 'bg-emerald-50 text-slate-900'
      : isPM && gameState === 'PLAYING'
        ? 'bg-[#FFF8EB] text-slate-900'
        : 'bg-[#F0F7FF] text-slate-900';

  // ==================== TITLE SCREEN ====================
  if (gameState === 'TITLE_MENU') {
    return (
      <main
        onClick={handleTitleMenuClick}
        className="relative h-dvh w-screen overflow-hidden bg-[#F5F7FA] text-slate-900 flex flex-col justify-between p-4 sm:p-6 lg:px-8 lg:py-6"
      >
        {/* Top bar: Centered Framed School Banner, Sound toggle anchored top-right */}
        <div className="relative flex flex-col items-center gap-2.5 md:flex-row md:justify-center w-full z-10 shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            className="self-end md:self-auto md:absolute md:right-0 md:top-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-600" />}
            <span>{isMuted ? 'Ses Kapalı' : '16-Bit Ses Açık'}</span>
          </button>

          <div className="inline-flex items-center gap-3.5 sm:gap-5 px-3.5 py-2.5 sm:px-6 sm:py-3.5 rounded-[22px] bg-[#FBF8EF] border-[3.5px] border-[#C5A253] shadow-[0_5px_0_#C5A253] max-w-full">
            <div className="w-16 h-16 sm:w-24 sm:h-24 lg:w-28 lg:h-28 rounded-full bg-white ring-[4px] ring-[#A8B89F] overflow-hidden shrink-0 flex items-center justify-center">
              <img
                src="/assets/aistudio/logo_7624c759.png"
                alt="Bahçelievler İlkokulu Logosu"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-[1.225] translate-x-[1.89%] -translate-y-[6.35%]"
              />
            </div>
            <div className="flex flex-col min-w-0 pr-1 sm:pr-2">
              <span className="font-school-serif font-black tracking-[0.02em] text-[#2A5724] leading-[0.98] text-lg sm:text-[30px] lg:text-[38px] whitespace-nowrap">
                <span className="text-[1.16em]">B</span>AHÇELİEVLER
              </span>
              <span className="font-school-serif font-black tracking-[0.02em] text-[#2A5724] leading-[0.98] text-lg sm:text-[30px] lg:text-[38px] whitespace-nowrap">
                <span className="text-[1.16em]">İ</span>LKOKULU
              </span>
              <span className="font-display font-extrabold text-[#36291D] text-xs sm:text-lg lg:text-xl leading-tight mt-1 whitespace-nowrap">
                Eğitsel Oyun-5
              </span>
            </div>
          </div>
        </div>

        {/* Center Stage: Title + 4 Very Large Side-by-Side Circular Game Buttons + Start Action */}
        <div className="flex-1 min-h-0 w-full max-w-[1400px] mx-auto flex flex-col items-center justify-center gap-4 sm:gap-6 lg:gap-7 py-2">
          <div className="flex flex-col items-center text-center gap-1">
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-[42px] tracking-tight text-slate-900 leading-none">
              Saat Ustası
            </h1>
            <p className="text-xs sm:text-sm lg:text-base font-semibold text-slate-500">
              Oynamak istediğin oyun türünü seç
            </p>
          </div>

          {/* Four Extra-Large Side-by-Side Circular Mode Buttons */}
          <div
            role="radiogroup"
            aria-label="Oyun Türleri"
            className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 xl:gap-10 w-full items-start justify-items-center px-1 sm:px-2"
          >
            {MENU_OPTIONS.map((option) => {
              const isSelected = selectedMenuOption === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleMenuOptionClick(option)}
                  onDoubleClick={() => startMode(option.mode, option.category)}
                  className="group flex flex-col items-center gap-2.5 sm:gap-3.5 cursor-pointer focus-visible:outline-none"
                >
                  {/* Giant Circular Button Surface */}
                  <div
                    className={`relative rounded-full aspect-square w-[min(40vw,170px)] sm:w-[min(32vw,210px)] md:w-[min(21vw,275px,35dvh)] lg:w-[min(21.5vw,305px,40dvh)] xl:w-[min(21.5vw,325px,42dvh)] transition-all duration-200 ${
                      isSelected
                        ? `scale-[1.06] ring-[6px] sm:ring-[7px] ring-offset-[5px] ring-offset-[#F5F7FA] ${option.selectedRingClass}`
                        : 'ring-[4px] ring-white shadow-lg opacity-80 saturate-[0.9] group-hover:opacity-100 group-hover:saturate-100 group-hover:scale-[1.03] group-focus-visible:ring-blue-500'
                    }`}
                  >
                    {/* Circular Full-Bleed Image Background */}
                    <div
                      className={`w-full h-full rounded-full overflow-hidden relative flex items-center justify-center ${option.fallbackBg}`}
                    >
                      {/* Resilient Fallback Icon */}
                      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-white/90">
                        {option.id === 'FREE' && <Clock className="w-16 h-16" />}
                        {option.id === 'CHALLENGE_OO' && <Sun className="w-16 h-16" />}
                        {option.id === 'CHALLENGE_OS' && <Moon className="w-16 h-16" />}
                        {option.id === 'QUIZ' && <HelpCircle className="w-16 h-16" />}
                      </span>

                      <img
                        src={option.image}
                        alt={option.imageAlt}
                        referrerPolicy="no-referrer"
                        className={`relative z-10 w-full h-full object-cover rounded-full transition-transform duration-200 ${option.imageScaleClass}`}
                      />
                    </div>

                    {/* Active Selection Checkmark Badge on Rim */}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className={`absolute -top-1.5 -right-1.5 sm:top-1 sm:right-1 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full ${option.selectedCheckBg} text-white border-[3.5px] border-white shadow-lg flex items-center justify-center`}
                      >
                        <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Mode Label & Active Indicator Bar */}
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`font-display font-extrabold text-sm sm:text-base lg:text-xl text-center leading-tight transition-colors ${
                        isSelected
                          ? option.selectedTextClass
                          : 'text-slate-700 group-hover:text-slate-900'
                      }`}
                    >
                      {option.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        isSelected ? `w-14 ${option.selectedBarClass}` : 'w-0 bg-transparent'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary Start Action for Selected Circular Button */}
          <button
            type="button"
            onClick={() => startMode(activeMenuOption.mode, activeMenuOption.category)}
            className={`inline-flex items-center justify-center gap-2.5 px-7 sm:px-10 py-3 sm:py-3.5 rounded-2xl font-display font-extrabold text-base sm:text-lg lg:text-xl shadow-md transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${activeMenuOption.startBtnClass}`}
          >
            <span>{activeMenuOption.label} · Oyuna Başla</span>
            <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          </button>
        </div>

        {/* Single flat control-hint line + active menu track name */}
        <footer className="text-center text-xs sm:text-sm text-slate-500 font-medium z-10 shrink-0">
          {!isMuted && (
            <>
              <span className="text-slate-700 font-semibold">
                Fon Müziği: {menuTrackName}
              </span>
              <span aria-hidden="true"> · </span>
            </>
          )}
          Seçili oyuna tekrar tıkla veya Oyuna Başla butonuna bas
        </footer>
      </main>
    );
  }

  // ==================== MAIN PLAYING WORKSPACE ====================
  return (
    <main
      className={`h-dvh w-screen overflow-hidden transition-colors duration-300 ${canvasTheme} flex flex-col lg:grid lg:grid-cols-[1fr_360px]`}
    >
      {/* MOBILE TOP BAR (compact, hidden on lg desktop) */}
      <header
        className={`lg:hidden flex items-center justify-between gap-2 px-3 py-2 border-b shrink-0 transition-colors duration-300 ${
          isNight
            ? 'bg-slate-900/95 border-slate-800 text-slate-100'
            : 'bg-white/85 border-slate-200/80 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goToMainMenu}
            className={`p-2 rounded-lg cursor-pointer ${
              isNight ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
            }`}
            aria-label="Ana Sayfa"
          >
            <Home className="w-4 h-4" />
          </button>
          <div
            className={`flex items-center p-0.5 rounded-lg ${
              isNight ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => startMode('CHALLENGE')}
              className={`px-2 py-1 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                mode === 'CHALLENGE'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300'
                    : 'text-slate-600'
              }`}
            >
              Bulmaca
            </button>
            <button
              type="button"
              onClick={() => startMode('QUIZ')}
              className={`px-2 py-1 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                mode === 'QUIZ'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300'
                    : 'text-slate-600'
              }`}
            >
              Saat Seç
            </button>
            <button
              type="button"
              onClick={() => startMode('FREE')}
              className={`px-2 py-1 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                mode === 'FREE'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300'
                    : 'text-slate-600'
              }`}
            >
              Serbest
            </button>
          </div>
        </div>

        {mode !== 'FREE' ? (
          <div
            className={`flex items-center gap-2 text-xs font-bold font-mono-clock ${
              isNight ? 'text-slate-200' : 'text-slate-700'
            }`}
          >
            <span>
              {questionIndex + 1}/{queue.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>Puan: {score}</span>
          </div>
        ) : (
          <div className={`text-xs font-bold ${isNight ? 'text-slate-200' : 'text-slate-700'}`}>
            Serbest Kurulum
          </div>
        )}

        <button
          type="button"
          onClick={toggleMute}
          className={`p-2 rounded-lg cursor-pointer ${
            isNight ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
          }`}
          aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className={`w-4 h-4 ${isNight ? 'text-blue-400' : 'text-blue-600'}`} />
          )}
        </button>
      </header>

      {/* GIANT FULL-SCREEN CLOCK STAGE */}
      <section
        aria-label="Analog Saat Alanı"
        className="relative flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 lg:p-5 overflow-hidden"
      >
        {/* Night Sky Stars when OS >= 18:00 */}
        {isNight && (
          <svg
            aria-hidden="true"
            viewBox="0 0 800 600"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
          >
            <circle cx="95" cy="95" r="2.2" fill="#FEF3C7" />
            <circle cx="170" cy="52" r="1.6" fill="#E2E8F0" />
            <circle cx="68" cy="210" r="1.8" fill="#FEF3C7" />
            <circle cx="132" cy="480" r="2.1" fill="#E2E8F0" />
            <circle cx="72" cy="540" r="1.5" fill="#FEF3C7" />
            <circle cx="710" cy="180" r="2" fill="#FEF3C7" />
            <circle cx="745" cy="460" r="2.2" fill="#E2E8F0" />
            <circle cx="670" cy="530" r="1.7" fill="#FEF3C7" />
            <circle cx="240" cy="555" r="1.8" fill="#E2E8F0" />
            <circle cx="560" cy="58" r="1.9" fill="#FEF3C7" />
          </svg>
        )}

        {/* Celestial Body: Sun (Öğleden Önce / Gündüz) or Moon (Öğleden Sonra 18:00+) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 sm:top-5 sm:right-6 z-10 flex flex-col items-center gap-1"
        >
          {showSun && (
            <>
              <svg
                viewBox="0 0 120 120"
                className="w-16 h-16 sm:w-22 sm:h-22 lg:w-28 lg:h-28 drop-shadow-[0_6px_18px_rgba(245,158,11,0.35)]"
              >
                <circle cx="60" cy="60" r="36" fill="rgba(253,224,71,0.32)" />
                {Array.from({ length: 12 }).map((_, i) => {
                  const angle = (i * 30 * Math.PI) / 180;
                  const x1 = 60 + Math.cos(angle) * 33;
                  const y1 = 60 + Math.sin(angle) * 33;
                  const x2 = 60 + Math.cos(angle) * 48;
                  const y2 = 60 + Math.sin(angle) * 48;
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#F59E0B"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  );
                })}
                <circle cx="60" cy="60" r="26" fill="#FACC15" stroke="#F59E0B" strokeWidth="3" />
              </svg>
              <span className="text-[11px] sm:text-xs font-bold text-amber-800">
                {isPM ? 'Öğleden Sonra · Güneş' : 'Öğleden Önce · Güneş'}
              </span>
            </>
          )}

          {isNight && (
            <>
              <svg
                viewBox="0 0 120 120"
                className="w-16 h-16 sm:w-22 sm:h-22 lg:w-28 lg:h-28 drop-shadow-[0_6px_22px_rgba(253,230,138,0.35)]"
              >
                <circle cx="60" cy="60" r="42" fill="rgba(253,230,138,0.12)" />
                <path
                  d="M72 24 C50 26, 34 43, 34 64 C34 86, 52 102, 74 100 C57 94, 49 79, 49 62 C49 44, 58 31, 72 24 Z"
                  fill="#FDE68A"
                  stroke="#F59E0B"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <circle cx="84" cy="40" r="3" fill="#FEF3C7" />
                <circle cx="94" cy="62" r="2" fill="#FEF3C7" />
                <circle cx="78" cy="78" r="2.2" fill="#FEF3C7" />
              </svg>
              <span className="text-[11px] sm:text-xs font-bold text-amber-200">
                Akşam / Gece · Ay
              </span>
            </>
          )}
        </div>

        {/* Top-left floating home & helper toggle on desktop (non-intrusive, corner only) */}
        <div className="hidden lg:flex items-center gap-2 absolute top-4 left-4 z-10">
          <button
            type="button"
            onClick={goToMainMenu}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isNight
                ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white/90 hover:bg-white border-slate-200/90 text-slate-700'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Ana Ekran</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound16Bit.playButtonClick();
              setShowMinuteHelpers((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isNight
                ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white/90 hover:bg-white border-slate-200/90 text-slate-700'
            }`}
          >
            <span>{showMinuteHelpers ? 'Dakika Sayılarını Gizle' : 'Dakika Sayılarını Göster'}</span>
          </button>
        </div>

        {/* Top-center floating green toast banner over clock edge ONLY when correct */}
        {feedback === 'correct' && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute top-3 lg:top-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white shadow-lg"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-display font-bold text-base sm:text-lg whitespace-nowrap">
              Harika! Doğru Saat!
            </span>
          </div>
        )}

        {/* Clock Container sized to fill available height & width */}
        <div className="w-full h-full flex items-center justify-center relative z-0">
          <div className="h-full max-h-[min(92dvh,88vw)] lg:max-h-[93dvh] aspect-square flex items-center justify-center">
            <InteractiveClock
              hour12={hour12}
              minute={minute}
              period={period}
              onChange={handleClockChange}
              feedback={feedback}
              isNight={isNight}
              handsLocked={mode === 'QUIZ'}
              showMinuteHelpers={showMinuteHelpers}
              revealResetKey={`${mode}-${challengeCategory}-${questionIndex}`}
            />
          </div>
        </div>
      </section>

      {/* CONTROL & MISSION PANEL (Right rail on desktop, compact dock on mobile) */}
      <aside
        className={`border-t lg:border-t-0 lg:border-l px-4 py-3 sm:px-5 sm:py-4 lg:p-6 flex flex-col justify-between gap-3 lg:gap-5 shrink-0 z-10 transition-colors duration-300 ${
          isNight
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Desktop Header & Mode Switch */}
        <div className="hidden lg:flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`font-display font-extrabold text-xl tracking-tight whitespace-nowrap ${
                isNight ? 'text-white' : 'text-slate-900'
              }`}
            >
              Saat Ustası
            </span>
            <button
              type="button"
              onClick={toggleMute}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNight
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className={`w-4 h-4 ${isNight ? 'text-blue-400' : 'text-blue-600'}`} />
              )}
              <span>{isMuted ? 'Sessiz' : '16-Bit'}</span>
            </button>
          </div>

          {/* Segmented 3-Mode Switcher */}
          <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl ${isNight ? 'bg-slate-800' : 'bg-slate-100'}`}>
            <button
              type="button"
              onClick={() => startMode('CHALLENGE')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'CHALLENGE'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulmaca
            </button>
            <button
              type="button"
              onClick={() => startMode('QUIZ')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'QUIZ'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saat Seç
            </button>
            <button
              type="button"
              onClick={() => startMode('FREE')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'FREE'
                  ? isNight
                    ? 'bg-slate-950 text-blue-400 shadow-xs'
                    : 'bg-white text-blue-700 shadow-xs'
                  : isNight
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Serbest
            </button>
          </div>
        </div>

        {/* CENTER MISSION / DIGITAL DISPLAY */}
        {mode === 'CHALLENGE' ? (
          <div className="flex flex-col gap-2.5 lg:gap-3">
            {/* Bulmaca Kategori Seçici: Öğleden Önce Saatler / Öğleden Sonra Saatler */}
            <div className="flex flex-col gap-1">
              <span
                className={`text-[11px] font-bold ${
                  isNight ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                Bulmaca Kategorisi
              </span>
              <div
                className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl ${
                  isNight ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectChallengeCategory('OO')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    challengeCategory === 'OO'
                      ? 'bg-amber-400 text-slate-950 shadow-xs'
                      : isNight
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span>Öğleden Önce</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectChallengeCategory('OS')}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    challengeCategory === 'OS'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isNight
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                  <span>Öğleden Sonra</span>
                </button>
              </div>
            </div>

            {/* Unboxed metadata row */}
            <div
              className={`hidden lg:flex items-center justify-between text-xs font-semibold font-mono-clock ${
                isNight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              <span>
                Soru {questionIndex + 1} / {queue.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Puan: {score}</span>
              <span aria-hidden="true">·</span>
              <span>Seri: {streak}</span>
            </div>

            {/* Target Time Box */}
            <div
              className={`flex items-center justify-between lg:flex-col lg:items-center lg:justify-center rounded-2xl px-4 py-3 lg:py-4 gap-2 ${
                isNight ? 'bg-slate-950 border border-slate-800 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              <div className="flex flex-col lg:items-center">
                <span className="text-xs font-semibold text-slate-300">
                  Hedef Saat ({challengeCategory === 'OO' ? 'Öğleden Önce' : 'Öğleden Sonra'})
                </span>
                <div className="font-mono-clock text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wider leading-none mt-1">
                  {targetDigital.hh}:{targetDigital.mm}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound16Bit.playButtonClick();
                  setShowHintText((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer lg:mt-1"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                <span>{showHintText ? 'İpucunu Gizle' : 'Okunuş İpucu'}</span>
              </button>
            </div>

            {showHintText && (
              <p
                className={`text-center text-sm font-semibold rounded-xl px-3 py-2 ${
                  isNight ? 'text-slate-100 bg-slate-800' : 'text-slate-700 bg-slate-100'
                }`}
              >
                {formatTurkishReading(currentTarget)}
              </p>
            )}

            {/* Green Correct / Amber Wrong Feedback Alert */}
            {feedback === 'correct' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-emerald-600 text-white px-3.5 py-3 shadow-sm"
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-sm font-bold leading-snug">{feedbackMessage}</div>
              </div>
            )}

            {feedback === 'wrong' && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                  isNight
                    ? 'bg-amber-950/70 border-amber-700 text-amber-100'
                    : 'bg-amber-100 border-amber-300 text-amber-950'
                }`}
              >
                <AlertCircle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${isNight ? 'text-amber-400' : 'text-amber-700'}`}
                />
                <div className="text-xs sm:text-sm font-semibold leading-snug">
                  {feedbackMessage}
                </div>
              </div>
            )}
          </div>
        ) : mode === 'QUIZ' ? (
          /* QUIZ MODE: Read Analog Clock & Pick 1 of 2 Digital Clocks */
          <div className="flex flex-col gap-3 lg:gap-4">
            {/* Unboxed metadata row */}
            <div
              className={`hidden lg:flex items-center justify-between text-xs font-semibold font-mono-clock ${
                isNight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              <span>
                Soru {questionIndex + 1} / {queue.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Puan: {score}</span>
              <span aria-hidden="true">·</span>
              <span>Seri: {streak}</span>
            </div>

            <div className="flex flex-col gap-1">
              <h2
                className={`font-display text-lg lg:text-xl font-extrabold ${
                  isNight ? 'text-white' : 'text-slate-900'
                }`}
              >
                Analog saat kaçı gösteriyor?
              </h2>
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  isNight ? 'text-amber-300' : 'text-slate-600'
                }`}
              >
                {currentTarget.period === 'OO' ? (
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
                )}
                <span>Zaman Dilimi: {getPeriodLabel(currentTarget.period)}</span>
              </div>
            </div>

            {/* Two Digital Clock Options */}
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
              {quizChoices.map((choice, idx) => {
                const choiceParts = formatDigitalParts(choice);
                const isSelected = selectedChoiceIndex === idx;
                const isCorrectChoice = isSameClockTime(choice, currentTarget);
                const showGreen = feedback === 'correct' && isCorrectChoice;
                const showAmber = feedback === 'wrong' && isSelected && !isCorrectChoice;

                return (
                  <button
                    key={`${formatDigital24(choice)}-${idx}`}
                    type="button"
                    onClick={() => handleQuizChoice(idx)}
                    disabled={feedback === 'correct'}
                    className={`min-h-[72px] lg:min-h-[82px] rounded-2xl border-2 px-4 py-3 flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      showGreen
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                        : showAmber
                          ? isNight
                            ? 'bg-amber-950/70 border-amber-500 text-amber-100'
                            : 'bg-amber-100 border-amber-500 text-amber-950'
                          : isNight
                            ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-white'
                    }`}
                  >
                    <span className="text-xs font-bold opacity-75 font-mono-clock">
                      {idx === 0 ? 'A' : 'B'}
                    </span>
                    <span className="font-mono-clock text-3xl sm:text-4xl font-bold tracking-wider">
                      {choiceParts.hh}:{choiceParts.mm}
                    </span>
                    <span className="w-5 flex justify-end">
                      {showGreen && <CheckCircle2 className="w-5 h-5 text-white" />}
                      {showAmber && <AlertCircle className="w-5 h-5 text-amber-500" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {isPM && (
              <p className={`text-[11px] font-semibold ${isNight ? 'text-indigo-300' : 'text-indigo-700'}`}>
                İpucu: Öğleden sonraki karşılığını açmak için saat yuvarlağına dokunabilirsin.
              </p>
            )}

            {/* Green Correct / Amber Wrong Feedback Alert */}
            {feedback === 'correct' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-emerald-600 text-white px-3.5 py-3 shadow-sm"
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-sm font-bold leading-snug">{feedbackMessage}</div>
              </div>
            )}

            {feedback === 'wrong' && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                  isNight
                    ? 'bg-amber-950/70 border-amber-700 text-amber-100'
                    : 'bg-amber-100 border-amber-300 text-amber-950'
                }`}
              >
                <AlertCircle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${isNight ? 'text-amber-400' : 'text-amber-700'}`}
                />
                <div className="text-xs sm:text-sm font-semibold leading-snug">
                  {feedbackMessage}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* FREE MODE: Live Digital & Turkish Reading */
          <div className="flex flex-col gap-3">
            <div
              className={`flex items-center justify-between lg:flex-col lg:items-center rounded-2xl px-4 py-3 lg:py-5 gap-2 ${
                isNight ? 'bg-slate-950 border border-slate-800 text-white' : 'bg-slate-900 text-white'
              }`}
            >
              <div className="flex flex-col lg:items-center">
                <span className="text-xs font-semibold text-slate-300">
                  Oluşturduğun Saat
                </span>
                <div className="font-mono-clock text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wider leading-none mt-1">
                  {currentDigital.hh}:{currentDigital.mm}
                </div>
                {isPM && (
                  <span className="font-mono-clock text-xs font-semibold text-indigo-300 mt-1.5">
                    Normal: {String(hour12).padStart(2, '0')}:{currentDigital.mm}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleRandomFreeClock}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer lg:mt-1"
              >
                <Shuffle className="w-3.5 h-3.5 text-blue-400" />
                <span>Rastgele Saat</span>
              </button>
            </div>

            <div className={`rounded-xl px-4 py-3 text-center ${isNight ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <p className={`text-sm sm:text-base font-bold leading-snug ${isNight ? 'text-slate-100' : 'text-slate-800'}`}>
                {formatTurkishReading(currentClock)}
              </p>
            </div>
          </div>
        )}

        {/* ÖĞLEDEN ÖNCE / ÖĞLEDEN SONRA SELECTOR (only in CHALLENGE & FREE modes) */}
        {mode !== 'QUIZ' && (
          <div className="flex flex-col gap-1.5">
            <div className={`flex items-center justify-between text-xs font-bold ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
              <span>Zaman Dilimi</span>
              <span className={`font-mono-clock ${isNight ? 'text-slate-400' : 'text-slate-500'}`}>
                {period === 'OO' ? '00:00 – 11:55' : '12:00 – 23:55'}
              </span>
            </div>
            <div className={`grid grid-cols-2 gap-2 p-1 rounded-xl ${isNight ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <button
                type="button"
                onClick={() => handlePeriodSelect('OO')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  period === 'OO'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : isNight
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="w-4 h-4 shrink-0" />
                <span>Öğleden Önce</span>
              </button>
              <button
                type="button"
                onClick={() => handlePeriodSelect('OS')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  period === 'OS'
                    ? isNight
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-800 text-white shadow-xs'
                    : isNight
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-4 h-4 shrink-0" />
                <span>Öğleden Sonra</span>
              </button>
            </div>
            {isPM && (
              <p className={`text-[11px] font-semibold ${isNight ? 'text-indigo-300' : 'text-indigo-700'}`}>
                İpucu: Öğleden sonraki karşılığını açmak için saat yuvarlağına dokun.
              </p>
            )}
          </div>
        )}

        {/* FINE-TUNE BUTTONS + PRIMARY CTA */}
        <div className="flex flex-col gap-2.5">
          {mode !== 'QUIZ' && (
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`flex items-center justify-between border rounded-xl px-2 py-1 ${
                  isNight ? 'bg-red-950/60 border-red-800/80' : 'bg-red-50 border-red-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => stepHour(-1)}
                  className={`p-2 rounded-lg cursor-pointer ${
                    isNight ? 'text-red-300 hover:bg-red-900/60' : 'text-red-700 hover:bg-red-100'
                  }`}
                  aria-label="Akrebi 1 saat geri al"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span
                  className={`text-xs font-bold whitespace-nowrap ${
                    isNight ? 'text-red-200' : 'text-red-800'
                  }`}
                >
                  Akrep (Kırmızı)
                </span>
                <button
                  type="button"
                  onClick={() => stepHour(1)}
                  className={`p-2 rounded-lg cursor-pointer ${
                    isNight ? 'text-red-300 hover:bg-red-900/60' : 'text-red-700 hover:bg-red-100'
                  }`}
                  aria-label="Akrebi 1 saat ileri al"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div
                className={`flex items-center justify-between border rounded-xl px-2 py-1 ${
                  isNight ? 'bg-blue-950/60 border-blue-800/80' : 'bg-blue-50 border-blue-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => stepMinute(-5)}
                  className={`p-2 rounded-lg cursor-pointer ${
                    isNight ? 'text-blue-300 hover:bg-blue-900/60' : 'text-blue-700 hover:bg-blue-100'
                  }`}
                  aria-label="Yelkovanı 5 dakika geri al"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span
                  className={`text-xs font-bold whitespace-nowrap ${
                    isNight ? 'text-blue-200' : 'text-blue-800'
                  }`}
                >
                  Yelkovan (Mavi)
                </span>
                <button
                  type="button"
                  onClick={() => stepMinute(5)}
                  className={`p-2 rounded-lg cursor-pointer ${
                    isNight ? 'text-blue-300 hover:bg-blue-900/60' : 'text-blue-700 hover:bg-blue-100'
                  }`}
                  aria-label="Yelkovanı 5 dakika ileri al"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {mode === 'CHALLENGE' && (
            <button
              type="button"
              onClick={feedback === 'correct' ? handleNextQuestion : handleCheckAnswer}
              className={`w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display font-bold text-base sm:text-lg text-white shadow-sm transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                feedback === 'correct'
                  ? 'bg-emerald-600 hover:bg-emerald-700 focus-visible:outline-emerald-600'
                  : 'bg-blue-600 hover:bg-blue-700 focus-visible:outline-blue-600'
              }`}
            >
              {feedback === 'correct' ? (
                <>
                  <span>
                    {questionIndex + 1 >= queue.length ? 'Sonuçları Gör' : 'Sonraki Saat'}
                  </span>
                  <ArrowRight className="w-5 h-5" />
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Saati Kontrol Et</span>
                </>
              )}
            </button>
          )}

          {mode === 'QUIZ' && feedback === 'correct' && (
            <button
              type="button"
              onClick={handleNextQuestion}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display font-bold text-base sm:text-lg text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all active:scale-[0.99] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <span>
                {questionIndex + 1 >= queue.length ? 'Sonuçları Gör' : 'Sonraki Saat'}
              </span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
        </div>
      </aside>

      {/* ==================== ROUND SUMMARY MODAL ==================== */}
      {gameState === 'ROUND_SUMMARY' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="summary-title"
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 flex flex-col items-center text-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Trophy className="w-9 h-9" />
            </div>

            <div className="flex flex-col gap-1.5">
              <h2 id="summary-title" className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Tebrikler, Saat Ustası!
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                {queue.length} karışık saat görevini tamamladın.
              </p>
            </div>

            <div className="w-full grid grid-cols-3 gap-2 py-3 border-y border-slate-200 font-mono-clock">
              <div className="flex flex-col">
                <span className="text-xs font-sans font-semibold text-slate-500">Toplam Puan</span>
                <span className="text-2xl font-bold text-emerald-700">{score}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-sans font-semibold text-slate-500">Doğru</span>
                <span className="text-2xl font-bold text-slate-900">
                  {correctCount}/{queue.length}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-sans font-semibold text-slate-500">En İyi Seri</span>
                <span className="text-2xl font-bold text-blue-700">{bestStreak}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <button
                type="button"
                onClick={() =>
                  mode === 'QUIZ'
                    ? startMode('QUIZ')
                    : startMode('CHALLENGE', challengeCategory)
                }
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tekrar Oyna</span>
              </button>
              <button
                type="button"
                onClick={() => startMode('FREE')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-base whitespace-nowrap cursor-pointer"
              >
                <span>Serbest Moda Geç</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
