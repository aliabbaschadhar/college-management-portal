import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id: quizId } = await params;
    const body = (await request.json()) as {
      answers?: Array<{ questionId: string; selectedOption: number }> | Record<string, number> | number[];
      studentId?: string;
      score?: number;
    };

    // Load user role
    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { id: true, role: true, student: { select: { id: true } } },
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: { orderBy: { id: "asc" } },
        course: { select: { courseCode: true } },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    let targetStudentId = user.student?.id;

    // Faculty marking hardform submission for a student
    if (user.role === "FACULTY" || user.role === "ADMIN") {
      if (!body.studentId) {
        return NextResponse.json({ error: "studentId is required for faculty submit" }, { status: 400 });
      }
      targetStudentId = body.studentId;
    }

    if (!targetStudentId) {
      return NextResponse.json({ error: "Forbidden: Student profile not found" }, { status: 403 });
    }

    // Validate that student submissions provide non-empty answers (arrays with >=1 item, objects with >=1 key)
    const hasAnswers =
      Boolean(body.answers) &&
      (Array.isArray(body.answers)
        ? body.answers.length > 0
        : typeof body.answers === "object"
          ? Object.keys(body.answers).length > 0
          : false);

    if (user.role === "STUDENT" && !hasAnswers) {
      return NextResponse.json({ error: "Answers are required for quiz submission" }, { status: 400 });
    }

    // Only faculty and admin can manually specify a score override (e.g. for hardform papers)
    // Students MUST have their score calculated strictly server-side from their answers
    let calculatedScore = (user.role === "FACULTY" || user.role === "ADMIN") ? (body.score ?? 0) : 0;
    let numericAnswersArray: number[] = [];

    if (hasAnswers && quiz.questions.length > 0) {
      let earnedMarks = 0;
      const defaultMarksPerQ = quiz.totalMarks / quiz.questions.length;

      // Case 1: Array of { questionId, selectedOption }
      if (Array.isArray(body.answers) && typeof body.answers[0] === "object" && body.answers[0] !== null) {
        const answerList = body.answers as Array<{ questionId: string; selectedOption: number }>;
        const answerMap = new Map(answerList.map((a) => [a.questionId, a.selectedOption]));

        quiz.questions.forEach((q) => {
          const selected = answerMap.get(q.id);
          if (selected !== undefined && selected === q.correctOption) {
            earnedMarks += q.marks || defaultMarksPerQ;
          }
        });
        calculatedScore = Math.round(earnedMarks);
        numericAnswersArray = answerList.map((a) => a.selectedOption);
      }
      // Case 2: Object key-value map { [questionId]: selectedOption }
      else if (typeof body.answers === "object" && !Array.isArray(body.answers)) {
        const answerMap = body.answers as Record<string, number>;
        quiz.questions.forEach((q) => {
          const selected = answerMap[q.id];
          if (selected !== undefined && selected === q.correctOption) {
            earnedMarks += q.marks || defaultMarksPerQ;
          }
        });
        calculatedScore = Math.round(earnedMarks);
        numericAnswersArray = Object.values(answerMap);
      }
      // Case 3: Positional array of numbers [0, 1, 2]
      else if (Array.isArray(body.answers)) {
        const numAnswers = body.answers as number[];
        quiz.questions.forEach((q, i) => {
          if (numAnswers[i] !== undefined && numAnswers[i] === q.correctOption) {
            earnedMarks += q.marks || defaultMarksPerQ;
          }
        });
        calculatedScore = Math.round(earnedMarks);
        numericAnswersArray = numAnswers;
      }
    }

    let attempt;
    // For students, atomically verify and reserve attempt within a serializable transaction to prevent race conditions
    if (user.role === "STUDENT") {
      try {
        attempt = await prisma.$transaction(
          async (tx) => {
            const existingAttempt = await tx.quizAttempt.findFirst({
              where: { quizId, studentId: targetStudentId },
            });
            if (existingAttempt) {
              throw new Error("ALREADY_SUBMITTED");
            }

            return await tx.quizAttempt.create({
              data: {
                quizId,
                studentId: targetStudentId,
                score: calculatedScore,
                totalMarks: quiz.totalMarks,
                answers: numericAnswersArray,
                quizTitle: quiz.title,
                courseCode: quiz.course?.courseCode ?? null,
              },
            });
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          }
        );
      } catch (err: unknown) {
        const errorObj = err as { code?: string; message?: string };
        if (
          errorObj?.message === "ALREADY_SUBMITTED" ||
          errorObj?.code === "P2034" ||
          errorObj?.message?.includes("deadlock") ||
          errorObj?.message?.includes("could not serialize access") ||
          errorObj?.message?.includes("Lock wait timeout")
        ) {
          return NextResponse.json({ error: "You have already submitted this quiz" }, { status: 400 });
        }
        throw err;
      }
    } else {
      // Faculty and Admin submit flow: preserve intentional absence of duplicate check
      attempt = await prisma.quizAttempt.create({
        data: {
          quizId,
          studentId: targetStudentId,
          score: calculatedScore,
          totalMarks: quiz.totalMarks,
          answers: numericAnswersArray,
          quizTitle: quiz.title,
          courseCode: quiz.course?.courseCode ?? null,
        },
      });
    }

    return NextResponse.json(attempt, { status: 201 });
  } catch (error) {
    console.error("POST /api/quizzes/[id]/submit error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    // Only Admin or Faculty can delete/reset student quiz attempts
    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { role: true, clerkId: true, faculty: { select: { id: true, department: true } } },
    });

    if (!user || !["ADMIN", "FACULTY"].includes(user.role)) {
      return NextResponse.json(
        { error: "Forbidden: Only faculty and administrators can reset quiz attempts" },
        { status: 403 }
      );
    }

    const { id: quizId } = await params;
    const { searchParams } = request.nextUrl;
    const studentId = searchParams.get("studentId");

    if (!studentId) {
      return NextResponse.json({ error: "studentId parameter is required" }, { status: 400 });
    }

    // Load quiz with course info to verify authorization
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { course: { select: { assignedFaculty: true, department: true } } },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    // Verify authorization: admin or faculty in same dept/assigned or quiz creator
    const isAdmin = user.role === "ADMIN";
    const isFacultyAllowed =
      user.faculty &&
      (quiz.course?.department === user.faculty.department ||
        quiz.course?.assignedFaculty === user.faculty.id);
    const isQuizCreator = quiz.createdBy === user.clerkId;

    if (!isAdmin && !isFacultyAllowed && !isQuizCreator) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.quizAttempt.deleteMany({
      where: {
        quizId,
        studentId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/quizzes/[id]/submit error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
