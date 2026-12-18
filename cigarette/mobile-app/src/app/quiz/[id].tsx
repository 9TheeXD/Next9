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
import { SkyBackground, GlassSurface, Rise } from "@/components/Sky";
import BreathRing from "@/components/BreathRing";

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
        <SkyBackground variant="calm" />
        <View style={styles.center}>
          <Text style={styles.errorText}>ไม่พบแบบทดสอบนี้</Text>
          <Pressable style={styles.button} onPress={handleClose} accessibilityRole="button">
            <Text style={styles.buttonText}>กลับไปที่ความรู้</Text>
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
        <SkyBackground variant="calm" />
        <GlassSurface style={styles.header}>
          <Pressable onPress={handleClose} style={styles.backButton} accessibilityRole="button" accessibilityLabel="ปิด">
            <Feather name="x" size={22} color={NB.text} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>แบบทดสอบ</Text>
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>{total} ข้อ</Text>
          </View>
        </GlassSurface>
        <ReadyGate
          kicker={`แบบทดสอบ · ${total} ข้อ`}
          title={quiz.title}
          subtitle={quiz.description}
          icon={quiz.icon}
          accent={NB.primary}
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
        <SkyBackground />
        <View style={styles.center}>
          <View style={styles.ring}>
            <BreathRing size={200} rings={3} style={{ position: "absolute" }} />
            <View style={styles.ringInner}><Feather name={score === shuffledQuestions.length ? "award" : (quiz.icon as any)} size={44} color={NB.onPrimary} /></View>
          </View>
          <Text style={styles.title} accessibilityRole="header">ทำแบบทดสอบเสร็จแล้ว</Text>
          <Text style={styles.scoreText}>
            คุณได้คะแนน {score} จาก {shuffledQuestions.length}
          </Text>
          <Text style={styles.subtitle}>
            {earnedBonusThisTime
              ? `ยอดเยี่ยม! คุณตอบถูกหมดเลย ได้รับโบนัส ${shuffledQuestions.length * 100} XP`
              : score === shuffledQuestions.length
              ? "ยอดเยี่ยม! คุณยังจำเนื้อหาได้ดี ได้รับ 5 XP สำหรับการทบทวน"
              : `เก่งมาก! ความรู้จะช่วยให้คุณเลิกบุหรี่ได้สำเร็จ ได้รับ ${score * 10} XP เป็นกำลังใจ`}
          </Text>
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={() => router.replace("/(tabs)/knowledge?tab=QUIZ" as any)} accessibilityRole="button">
            <Text style={styles.buttonText}>กลับไปที่ความรู้</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <SkyBackground variant="calm" />
      <GlassSurface style={styles.header}>
        <Pressable onPress={handleClose} style={styles.backButton} accessibilityRole="button" accessibilityLabel="ปิดแบบทดสอบ">
          <Feather name="x" size={22} color={NB.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{quiz.title}</Text>
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            {currentQuestionIndex + 1} / {shuffledQuestions.length}
          </Text>
        </View>
      </GlassSurface>
      <View style={styles.qTrack}>
        <View style={[styles.qFill, { width: `${((currentQuestionIndex + (isAnswered ? 1 : 0)) / shuffledQuestions.length) * 100}%` }]} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.questionCard}>
          <Text style={styles.questionText} accessibilityRole="header">{question.question}</Text>
        </View>

        <View style={styles.optionsContainer}>
          {question.options.map((opt, idx) => {
            const right = isAnswered && idx === question.correctAnswerIndex;
            const wrong = isAnswered && idx === selectedOption && !right;
            const bgColor: string = right ? NB.primaryDim : wrong ? NB.dangerDim : NB.surface;
            const borderColor: string = right ? NB.primary : wrong ? NB.danger : NB.surface;

            return (
              <Pressable
                key={idx}
                style={({ pressed }) => [
                  styles.optionButton,
                  { backgroundColor: bgColor, borderColor },
                  isAnswered && !right && !wrong && styles.optionDim,
                  pressed && !isAnswered && styles.pressed,
                ]}
                onPress={() => handleSelectOption(idx)}
                disabled={isAnswered}
                accessibilityRole="button"
                accessibilityState={{ disabled: isAnswered, selected: idx === selectedOption }}
              >
                <View style={[styles.optionMark, right && { backgroundColor: NB.primary }, wrong && { backgroundColor: NB.danger }]}>
                  {right ? (
                    <Feather name="check" size={18} color={NB.onPrimary} />
                  ) : wrong ? (
                    <Feather name="x" size={18} color={NB.onDanger} />
                  ) : (
                    <Text style={styles.optionLetter}>{"กขคงจฉ"[idx] ?? idx + 1}</Text>
                  )}
                </View>
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>

        {isAnswered && (
          <View style={styles.explanationCard} accessibilityLiveRegion="polite">
            <View style={styles.resultRow}>
              <Feather name={isCorrect ? "check-circle" : "info"} size={20} color={isCorrect ? NB.primary : NB.danger} />
              <Text style={[styles.resultTitle, { color: isCorrect ? NB.primary : NB.danger }]}>
                {isCorrect ? "ถูกต้อง!" : "ยังไม่ใช่"}
              </Text>
            </View>
            <Text style={styles.explanationText}>{question.explanation}</Text>
          </View>
        )}
      </ScrollView>

      {isAnswered && (
        <GlassSurface style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.nextButton, submitting && styles.disabledButton, pressed && styles.pressed]}
            onPress={handleNext}
            disabled={submitting}
            accessibilityRole="button"
          >
            <Text style={styles.nextButtonText}>
              {currentQuestionIndex === shuffledQuestions.length - 1
                ? "ดูผลคะแนน"
                : "ข้อถัดไป"}
            </Text>
            <Feather name="arrow-right" size={20} color={NB.onPrimary} />
          </Pressable>
        </GlassSurface>
      )}
    </SafeAreaView>
  );
}

const F = NB.font;
const B = NB.body;
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: NB.bg, overflow: "hidden" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, width: "100%", maxWidth: 560, alignSelf: "center" },
  errorText: { fontFamily: F, fontSize: 20, fontWeight: "700", color: NB.text, marginBottom: 16 },
  pressed: { transform: [{ scale: 0.97 }] },
  button: { minHeight: 56, justifyContent: "center", paddingHorizontal: 32, backgroundColor: NB.primary, borderRadius: NB.r.pill, ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  buttonText: { fontFamily: F, fontSize: 17, fontWeight: "800", color: NB.onPrimary },

  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginHorizontal: 12, marginTop: 10, paddingHorizontal: 4, paddingVertical: 4, borderRadius: NB.r.pill, zIndex: 2 },
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontFamily: F, fontSize: 16, lineHeight: 24, fontWeight: "700", color: NB.text },
  progressContainer: { minWidth: 56, minHeight: 36, paddingHorizontal: 12, borderRadius: NB.r.pill, backgroundColor: NB.primaryDim, alignItems: "center", justifyContent: "center", marginRight: 6 },
  progressText: { fontFamily: F, fontSize: 14, fontWeight: "700", color: NB.primary },
  qTrack: { height: 6, borderRadius: NB.r.pill, backgroundColor: NB.surfaceHi, marginHorizontal: 28, marginTop: 12, overflow: "hidden" },
  qFill: { height: "100%", borderRadius: NB.r.pill, backgroundColor: NB.primary },

  scroll: { flex: 1 },
  scrollContent: { padding: 24, paddingBottom: 40, width: "100%", maxWidth: 600, alignSelf: "center" },
  questionCard: { marginBottom: 24 },
  questionText: { fontFamily: F, fontSize: 24, fontWeight: "800", color: NB.text, lineHeight: 36 },

  optionsContainer: { gap: 12 },
  optionButton: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 64, borderRadius: NB.r.lg, borderWidth: 2, ...NB.shadow.sm },
  optionDim: { opacity: 0.72 },
  optionMark: { width: 36, height: 36, borderRadius: 18, backgroundColor: NB.surfaceHi, alignItems: "center", justifyContent: "center" },
  optionLetter: { fontFamily: F, fontSize: 16, fontWeight: "700", color: NB.primary },
  optionText: { flex: 1, fontFamily: B, fontSize: 17, lineHeight: 25, color: NB.text, fontWeight: "500" },

  explanationCard: { marginTop: 24, padding: 20, backgroundColor: NB.surface, borderRadius: NB.r.lg, ...NB.shadow.md },
  resultRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  resultTitle: { fontFamily: F, fontSize: 18, lineHeight: 26, fontWeight: "800" },
  explanationText: { fontFamily: B, fontSize: 16, color: NB.textDim, lineHeight: 25 },

  footer: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, borderWidth: 0, borderTopWidth: 1, borderTopColor: NB.glassLine, borderTopLeftRadius: NB.r.xl, borderTopRightRadius: NB.r.xl },
  nextButton: { flexDirection: "row", gap: 10, backgroundColor: NB.primary, minHeight: 56, justifyContent: "center", borderRadius: NB.r.pill, alignItems: "center", width: "100%", maxWidth: 552, alignSelf: "center", ...NB.shadow.md, shadowColor: NB.primary, shadowOpacity: 0.3 },
  disabledButton: { opacity: 0.5 },
  nextButtonText: { fontFamily: F, fontSize: 17, fontWeight: "800", color: NB.onPrimary },

  ring: { width: 200, height: 200, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  ringInner: { width: 104, height: 104, borderRadius: 52, backgroundColor: NB.primary, alignItems: "center", justifyContent: "center", ...NB.shadow.lg, shadowColor: NB.primary, shadowOpacity: 0.35 },
  title: { fontFamily: F, fontSize: 28, lineHeight: 38, fontWeight: "800", color: NB.text, marginBottom: 8, textAlign: "center" },
  scoreText: { fontFamily: F, fontSize: 20, lineHeight: 28, fontWeight: "700", color: NB.primary, marginBottom: 8 },
  subtitle: { fontFamily: B, fontSize: 16, lineHeight: 25, color: NB.textDim, textAlign: "center", marginBottom: 28 },
});
