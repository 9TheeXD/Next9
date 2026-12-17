import React, { useState, useMemo } from "react";
import { View, Text, StyleSheet, SafeAreaView, Pressable, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { QUIZ_BANK } from "@/utils/quizBank";
import { api } from "@/lib/api";
import { useGamification } from "@/contexts/GamificationContext";
import { useAppSounds } from "@/hooks/useAppSounds";
import ReadyGate from "@/components/ReadyGate";
import { NB } from "@/constants/theme";

export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addXP, perfectQuizzes, markQuizPerfect, completeDailyMission } = useGamification();
  const { playCorrect, playWrong, playWin, playClick, playNav } = useAppSounds();
  const router = useRouter();
  const quiz = QUIZ_BANK.find((q) => q.id === id);

  const shuffledQuestions = useMemo(() => {
    if (!quiz) return [];
    return [...quiz.questions].sort(() => Math.random() - 0.5);
  }, [quiz]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [earnedBonusThisTime, setEarnedBonusThisTime] = useState(false);
  // The quiz opens on a short "what this is" screen; questions show after the user taps start.
  const [started, setStarted] = useState(false);

  const handleClose = () => {
    playNav();
    router.replace("/(tabs)/knowledge?tab=QUIZ" as any);
  };

  if (!quiz) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <Text style={styles.errorText}>Quiz not found.</Text>
          <Pressable style={styles.backButton} onPress={handleClose}>
            <Feather name="x" size={20} color={NB.text} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!started) {
    const total = shuffledQuestions.length;
    const alreadyPerfect = perfectQuizzes.includes(quiz.id);
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable onPress={handleClose} style={styles.backButton} accessibilityRole="button" accessibilityLabel="ปิด">
            <Feather name="x" size={20} color={NB.textMute} />
          </Pressable>
          <Text style={styles.headerTitle}>แบบทดสอบ</Text>
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>{total} ข้อ</Text>
          </View>
        </View>
        <ReadyGate
          tone="light"
          kicker={`แบบทดสอบ · ${total} ข้อ`}
          title={quiz.title}
          subtitle={quiz.description}
          icon={quiz.icon}
          accent={quiz.color}
          steps={[
            `มีทั้งหมด ${total} ข้อ อ่านคำถามแล้วแตะคำตอบที่คิดว่าถูก`,
            "ตอบแล้วจะเห็นเฉลยพร้อมคำอธิบายทันที จากนั้นกดปุ่มด้านล่างเพื่อไปข้อถัดไป",
            "ไม่จับเวลา ค่อยๆ อ่านได้เลย",
            alreadyPerfect ? "คุณเคยได้คะแนนเต็มชุดนี้แล้ว รอบนี้เป็นการทบทวน" : `ตอบถูกทุกข้อ รับโบนัส ${total * 100} XP`,
          ]}
          onStart={() => {
            playClick();
            setStarted(true);
          }}
          onCancel={handleClose}
          cancelLabel="กลับไปก่อน"
        />
      </SafeAreaView>
    );
  }

  const question = shuffledQuestions[currentQuestionIndex];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === question.correctAnswerIndex;

  const handleSelectOption = (index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
    if (index === question.correctAnswerIndex) {
      setScore((prev) => prev + 1);
      playCorrect();
    } else {
      playWrong();
    }
  };

  const handleNext = async () => {
    playClick();
    if (currentQuestionIndex < shuffledQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      // Finish quiz
      setSubmitting(true);
      const finalScore = score;
      try {
        if (finalScore === shuffledQuestions.length) {
          if (!perfectQuizzes.includes(quiz.id)) {
            markQuizPerfect(quiz.id);
            setEarnedBonusThisTime(true);
            addXP(shuffledQuestions.length * 100, "ทำคะแนนเต็มได้สำเร็จ! รับโบนัสพิเศษ");
          } else {
            addXP(5, "ทบทวนแบบทดสอบเสร็จสิ้น");
          }
        } else {
          addXP(score * 10, `ตอบถูก ${score}/${shuffledQuestions.length} ข้อ!`);
        }
        completeDailyMission('quiz');
        await api.postQuizResult({
          quizId: quiz.id,
          score: finalScore,
          maxScore: shuffledQuestions.length,
        });
        api.postActionLog({
          action: "QUIZ_COMPLETE",
          details: `ทำแบบทดสอบ: ${quiz.title} ได้ ${finalScore}/${shuffledQuestions.length} คะแนน`,
        }).catch(() => {});
      } catch (err) {
        // fail silently for now
      } finally {
        setSubmitting(false);
        setIsFinished(true);
        if (finalScore === shuffledQuestions.length) playWin();
      }
    }
  };

  if (isFinished) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <View style={styles.ring}><View style={styles.ringInner}><Feather name={quiz.icon as any} size={44} color={NB.primary} /></View></View>
          <Text style={styles.title}>ทำแบบทดสอบเสร็จสิ้น!</Text>
          <Text style={styles.scoreText}>
            คุณได้คะแนน {score} จาก {shuffledQuestions.length}
          </Text>
          <Text style={styles.subtitle}>
            {earnedBonusThisTime
              ? `ยอดเยี่ยม! คุณตอบถูกหมดเลย ได้รับโบนัส ${shuffledQuestions.length * 100} XP`
              : score === shuffledQuestions.length
              ? "ยอดเยี่ยม! คุณยังจำเนื้อหาได้ดีเยี่ยม ได้รับ 2 XP สำหรับการทบทวน"
              : "เก่งมาก! ความรู้จะช่วยให้คุณเลิกบุหรี่ได้สำเร็จ ได้รับ 2 XP เป็นกำลังใจ"}
          </Text>
          <Pressable style={styles.button} onPress={() => router.replace("/(tabs)/knowledge?tab=QUIZ" as any)}>
            <Text style={styles.buttonText}>กลับไปที่ความรู้</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={handleClose} style={styles.backButton}>
          <Feather name="x" size={20} color={NB.textMute} />
        </Pressable>
        <Text style={styles.headerTitle}>{quiz.title}</Text>
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            {currentQuestionIndex + 1} / {shuffledQuestions.length}
          </Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.questionCard}>
          <Text style={styles.questionText}>{question.question}</Text>
        </View>

        <View style={styles.optionsContainer}>
          {question.options.map((opt, idx) => {
            let bgColor: string = NB.surface;
            let borderColor = "rgba(0,0,0,0.1)";

            if (isAnswered) {
              if (idx === question.correctAnswerIndex) {
                bgColor = "rgba(94,224,193,0.15)";
                borderColor = NB.primary;
              } else if (idx === selectedOption) {
                bgColor = "rgba(255,122,107,0.15)";
                borderColor = NB.danger;
              }
            } else if (idx === selectedOption) {
              bgColor = "rgba(94,224,193,0.2)";
              borderColor = NB.primary;
            }

            return (
              <Pressable
                key={idx}
                style={[
                  styles.optionButton,
                  { backgroundColor: bgColor, borderColor },
                ]}
                onPress={() => handleSelectOption(idx)}
                disabled={isAnswered}
              >
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>

        {isAnswered && (
          <View style={styles.explanationCard}>
            <Text
              style={[
                styles.resultTitle,
                { color: isCorrect ? NB.primary : NB.danger },
              ]}
            >
              {isCorrect ? "Correct!" : "Not quite!"}
            </Text>
            <Text style={styles.explanationText}>{question.explanation}</Text>
          </View>
        )}
      </ScrollView>

      {isAnswered && (
        <View style={styles.footer}>
          <Pressable
            style={[styles.nextButton, submitting && styles.disabledButton]}
            onPress={handleNext}
            disabled={submitting}
          >
            <Text style={styles.nextButtonText}>
              {currentQuestionIndex === shuffledQuestions.length - 1
                ? "Finish Quiz"
                : "Next Question"}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  errorText: { fontSize: 18, color: NB.text, marginBottom: 16 },
  button: { minHeight: 52, justifyContent: "center", paddingHorizontal: 32, backgroundColor: NB.primary, borderRadius: NB.r.pill },
  buttonText: { fontSize: 17, fontWeight: "800", color: NB.onPrimary },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: NB.line,
  },
  backButton: { padding: 8 },
  headerTitle: { fontSize: 16, fontWeight: "700", color: NB.text },
  progressContainer: { padding: 8 },
  progressText: { fontSize: 14, fontWeight: "600", color: NB.primary },

  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 40 },
  questionCard: {
    marginBottom: 32,
  },
  questionText: { fontSize: 26, fontWeight: "800", color: NB.text, lineHeight: 36 },
  
  optionsContainer: { gap: 12 },
  optionButton: {
    padding: 18,
    minHeight: 60,
    justifyContent: "center",
    borderRadius: NB.r.lg,
    borderWidth: 1,
  },
  optionText: { fontSize: 17, color: NB.text, fontWeight: "500" },

  explanationCard: {
    marginTop: 32,
    padding: 20,
    backgroundColor: NB.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: NB.line,
  },
  resultTitle: { fontSize: 18, fontWeight: "800", marginBottom: 8 },
  explanationText: { fontSize: 16, color: NB.textDim, lineHeight: 24 },

  footer: {
    padding: 24,
    borderTopWidth: 1,
    borderTopColor: NB.line,
  },
  nextButton: {
    backgroundColor: NB.primary,
    minHeight: 56,
    justifyContent: "center",
    borderRadius: NB.r.pill,
    alignItems: "center",
  },
  disabledButton: { opacity: 0.5 },
  nextButtonText: { fontSize: 17, fontWeight: "800", color: NB.onPrimary },

  ring: { width: 160, height: 160, borderRadius: 80, borderWidth: 1, borderColor: NB.primaryLine, backgroundColor: NB.primaryDim, alignItems: "center", justifyContent: "center", marginBottom: 28 },
  ringInner: { width: 112, height: 112, borderRadius: 56, backgroundColor: NB.surface, borderWidth: 1, borderColor: NB.primaryLine, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "800", color: NB.text, marginBottom: 12 },
  scoreText: { fontSize: 20, fontWeight: "700", color: NB.primary, marginBottom: 8 },
  subtitle: { fontSize: 15, color: NB.textDim, textAlign: "center", marginBottom: 32 },
});
