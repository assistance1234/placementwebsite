import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Lock, X } from "lucide-react";
import axios from "axios";
import NavBarP from "./NavBarP";
import ProgressBar from "./ProgressBar";

type QuestionType = "mcq" | "fill";

interface QuizQuestion {
  type: QuestionType;
  question: string;
  options?: string[];
  correctAnswer: string;
}

interface Lesson {
  id: number;
  title: string;
  type: "text";
  content: string;
  duration: string;
  isCompleted: boolean;
  isLocked: boolean;
  quiz: QuizQuestion[];
}

interface Chapter {
  id: number;
  title: string;
  isExpanded: boolean;
  lessons: Lesson[];
}

interface CourseData {
  title: string;
  description: string;
  icon: React.ReactNode;
  chapters: Chapter[];
}

interface CoursePlayerProps {
  courseId: string;
  courseData: CourseData;
}

interface ProgressData {
  completedLessons: Array<{
    chapterId: number;
    lessonId: number;
  }>;
}

const CoursePlayer: React.FC<CoursePlayerProps> = ({ courseId, courseData }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>(courseData.chapters);
  const [activeLesson, setActiveLesson] = useState<{
    chapterId: number;
    lesson: Lesson;
  } | null>(null);
  const [lessonCompleteTrigger, setLessonCompleteTrigger] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize user ID from localStorage
  useEffect(() => {
    const storedUserId = localStorage.getItem("userId");
    if (storedUserId) {
      setUserId(storedUserId);
    } else {
      setLoading(false);
    }
  }, []);

  // Fetch user progress
  useEffect(() => {
    const fetchProgress = async () => {
      if (!userId) return;

      try {
        setLoading(true);
        const response = await axios.get<ProgressData>(
          `http://localhost:3000/api/progress/${userId}/${courseId}`
        );

        if (!response?.data) {
          throw new Error("Invalid response structure");
        }

        const completedLessons = response.data.completedLessons || [];

        setChapters(prevChapters => {
          const updatedChapters = prevChapters.map(chapter => ({
            ...chapter,
            lessons: chapter.lessons.map(lesson => ({
              ...lesson,
              isCompleted: completedLessons.some(
                cl => cl.chapterId === chapter.id && cl.lessonId === lesson.id
              ),
            })),
          }));

          // Unlock appropriate lessons
          let foundFirstUnlocked = false;
          return updatedChapters.map(chapter => ({
            ...chapter,
            lessons: chapter.lessons.map((lesson, lessonIndex) => {
              if (lesson.isCompleted) return { ...lesson, isLocked: false };

              const prevLessonCompleted = lessonIndex > 0
                ? chapter.lessons[lessonIndex - 1].isCompleted
                : updatedChapters
                    .slice(0, chapter.id - 1)
                    .every(c => c.lessons.every(l => l.isCompleted));

              if (!foundFirstUnlocked && (lesson.id === 1 && chapter.id === 1)) {
                foundFirstUnlocked = true;
                return { ...lesson, isLocked: false };
              }

              if (prevLessonCompleted && !foundFirstUnlocked) {
                foundFirstUnlocked = true;
                return { ...lesson, isLocked: false };
              }

              return { ...lesson, isLocked: true };
            }),
          }));
        });

        setError(null);
      } catch (err) {
        console.error("Progress fetch error:", err);
        setError("Failed to load course progress. Please refresh.");
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [userId, courseId, lessonCompleteTrigger]);

  const toggleChapter = (chapterId: number) => {
    setChapters(prev =>
      prev.map(ch =>
        ch.id === chapterId ? { ...ch, isExpanded: !ch.isExpanded } : ch
      )
    );
  };

  const QuizComponent: React.FC<{
    questions: QuizQuestion[];
    onQuizComplete: () => void;
  }> = ({ questions, onQuizComplete }) => {
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [userAnswer, setUserAnswer] = useState("");
    const [showFeedback, setShowFeedback] = useState(false);
    const [score, setScore] = useState(0);

    const currentQuestion = questions[currentQuestionIndex];

    const handleMCQ = (answer: string) => {
      setUserAnswer(answer);
      setShowFeedback(true);
      if (answer === currentQuestion.correctAnswer) {
        setScore(prev => prev + 1);
      }
    };

    const handleFill = (e: React.FormEvent) => {
      e.preventDefault();
      setShowFeedback(true);
      
      const normalizedUserAnswer = userAnswer?.trim()?.toLowerCase() || "";
      const normalizedCorrectAnswer = currentQuestion.correctAnswer?.trim()?.toLowerCase() || "";
      
      if (normalizedUserAnswer === normalizedCorrectAnswer) {
        setScore(prev => prev + 1);
      }
    };

    const handleNextQuestion = () => {
      if (currentQuestionIndex < questions.length - 1) {
        setCurrentQuestionIndex(prev => prev + 1);
        setUserAnswer("");
        setShowFeedback(false);
      } else {
        onQuizComplete();
      }
    };

    return (
      <div className="mt-6 bg-white dark:bg-gray-800 p-4 rounded-lg animate-fadeIn">
        <h3 className="text-xl font-semibold mb-4 text-blue-600 dark:text-blue-400">
          Quiz ({currentQuestionIndex + 1}/{questions.length})
        </h3>
        
        <p className="mb-4 font-medium text-gray-800 dark:text-gray-200">
          {currentQuestion.question}
        </p>

        {currentQuestion.type === "mcq" ? (
          <div className="grid gap-2">
            {currentQuestion.options?.map((option, index) => (
              <button
                key={index}
                onClick={() => handleMCQ(option)}
                className={`p-3 rounded-lg text-left transition-all ${
                  showFeedback && userAnswer === option
                    ? option === currentQuestion.correctAnswer
                      ? "bg-green-600 dark:bg-green-800 text-white"
                      : "bg-red-600 dark:bg-red-800 text-white"
                    : "bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200"
                }`}
                disabled={showFeedback}
              >
                {option}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleFill} className="flex gap-2 items-center">
            <input
              type="text"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              className="flex-1 p-2 rounded border dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              disabled={showFeedback}
              placeholder="Your answer"
            />
            <button
              type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
              disabled={showFeedback || !userAnswer.trim()}
            >
              Check
            </button>
          </form>
        )}

        {showFeedback && (
          <div className="mt-3">
            {userAnswer.trim().toLowerCase() === currentQuestion.correctAnswer.trim().toLowerCase() ? (
              <span className="text-green-600 dark:text-green-400 font-semibold">Correct!</span>
            ) : (
              <span className="text-red-600 dark:text-red-400 font-semibold">
                Incorrect. Correct answer: {currentQuestion.correctAnswer}
              </span>
            )}
          </div>
        )}

        {showFeedback && (
          <button
            onClick={handleNextQuestion}
            className="mt-4 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {currentQuestionIndex < questions.length - 1 ? "Next Question →" : "Finish Quiz"}
          </button>
        )}

        {currentQuestionIndex === questions.length - 1 && showFeedback && (
          <p className="mt-4 font-semibold text-blue-800 dark:text-blue-300">
            Your Score: {score}/{questions.length}
          </p>
        )}
      </div>
    );
  };

  const handleLessonComplete = async (chapterId: number, lessonId: number) => {
    try {
      // Update local state first for immediate UI feedback
      setChapters(prevChapters =>
        prevChapters.map(chapter => {
          if (chapter.id !== chapterId) return chapter;

          const updatedLessons = chapter.lessons.map(lesson => {
            if (lesson.id !== lessonId) return lesson;
            return { ...lesson, isCompleted: true };
          });

          // Unlock next lesson in the same chapter
          const currentLessonIndex = chapter.lessons.findIndex(l => l.id === lessonId);
          if (currentLessonIndex < chapter.lessons.length - 1) {
            updatedLessons[currentLessonIndex + 1].isLocked = false;
          }

          return { ...chapter, lessons: updatedLessons };
        })
      );

      // Save to backend
      if (userId) {
        await axios.post("http://localhost:3000/api/progress", {
          userId,
          courseId,
          chapterId,
          lessonId,
        });
      }

      setActiveLesson(null);
      setLessonCompleteTrigger(prev => prev + 1);
    } catch (err) {
      console.error("Error completing lesson:", err);
      setError("Failed to save progress. Please try again.");
      // Revert UI changes if save fails
      setLessonCompleteTrigger(prev => prev + 1);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-lg">Loading course content...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center bg-red-100 dark:bg-red-900 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-bold text-red-800 dark:text-red-200 mb-2">
            Error Loading Course
          </h2>
          <p className="text-red-600 dark:text-red-300 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <NavBarP />
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Course Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div className="flex items-center gap-4">
              <div className="flex-shrink-0">{courseData.icon}</div>
              <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">
                {courseData.title}
              </h1>
            </div>
          </div>

          {/* Course Description */}
          <div className="mb-8">
            <p className="text-lg text-gray-600 dark:text-gray-300">
              {courseData.description}
            </p>
          </div>

          {/* Progress Bar */}
          {userId && (
            <ProgressBar
              userId={userId}
              courseId={courseId}
              chapters={chapters}
              onLessonComplete={() => setLessonCompleteTrigger(prev => prev + 1)}
            />
          )}

          {/* Chapters List */}
          <div className="space-y-6">
            {chapters.map(chapter => {
              const chapterCompleted = chapter.lessons.every(l => l.isCompleted);
              const completedCount = chapter.lessons.filter(l => l.isCompleted).length;
              const totalLessons = chapter.lessons.length;

              return (
                <div
                  key={chapter.id}
                  className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden transition-all"
                >
                  <button
                    className="w-full flex items-center justify-between p-6 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    onClick={() => toggleChapter(chapter.id)}
                    aria-expanded={chapter.isExpanded}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xl font-semibold ${
                          chapterCompleted
                            ? "text-green-600 dark:text-green-400"
                            : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {chapter.title}
                      </span>
                      <span className="text-sm text-gray-500 dark:text-gray-400">
                        ({completedCount}/{totalLessons})
                      </span>
                      {chapterCompleted && (
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                      )}
                    </div>
                    {chapter.isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    )}
                  </button>

                  {chapter.isExpanded && (
                    <div className="px-6 pb-6 animate-fadeIn">
                      <div className="space-y-3">
                        {chapter.lessons.map(lesson => (
                          <div
                            key={lesson.id}
                            className={`flex items-center justify-between p-4 rounded-lg transition-colors ${
                              lesson.isLocked
                                ? "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                                : "bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer"
                            }`}
                            onClick={() =>
                              !lesson.isLocked &&
                              setActiveLesson({ chapterId: chapter.id, lesson })
                            }
                          >
                            <div>
                              <h3 className="font-medium text-gray-900 dark:text-white">
                                {lesson.title}
                              </h3>
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {lesson.duration}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {lesson.isLocked && (
                                <Lock className="w-5 h-5 text-gray-400" />
                              )}
                              {lesson.isCompleted && (
                                <CheckCircle2 className="w-5 h-5 text-green-500" />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Lesson Modal */}
        {activeLesson && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto relative shadow-2xl">
              <button
                onClick={() => setActiveLesson(null)}
                className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                aria-label="Close"
              >
                <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
              </button>

              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {activeLesson.lesson.title}
                </h2>

                <div className="prose dark:prose-invert max-w-none">
                  {activeLesson.lesson.content
                    .split("\n")
                    .filter(para => para.trim()) // Filter out empty paragraphs
                    .map((paragraph, index) => (
                      <p key={index} className="mb-4">
                        {paragraph}
                      </p>
                    ))}
                </div>

                {activeLesson.lesson.quiz.length > 0 ? (
                  <QuizComponent
                    questions={activeLesson.lesson.quiz}
                    onQuizComplete={() =>
                      handleLessonComplete(activeLesson.chapterId, activeLesson.lesson.id)
                    }
                  />
                ) : (
                  <button
                    onClick={() =>
                      handleLessonComplete(activeLesson.chapterId, activeLesson.lesson.id)
                    }
                    className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Mark as Complete
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default CoursePlayer;