// ==========================================
    //DOM Elements, Constants & State
// ==========================================

    // Home Elements
        const startContainer = document.querySelector(".start-container");
        const startForm = document.querySelector(".start-form");
        const categorySelect = document.querySelector(".category");
        const startBtn = document.querySelector(".start-btn");

    // Quiz Elements
        const quizContainer = document.querySelector(".quiz-container");
        const questionNumber = document.querySelector(".question-number");
        const scoreHtml = document.querySelector(".score");
        const questionHtml = document.querySelector(".quiz-h1");
        const options = document.querySelector(".options");
        const gradeRailContainer = document.querySelector(".grade-rails");
        const quizMain = document.querySelector(".main-content");
        const quitBtn = document.querySelector(".quit-btn");
        const backHome = document.querySelector(".back-to-home");
        const backHomeBtn = document.querySelector(".back-to-home-btn");

    // Result Elements
        const resultContainer = document.querySelector(".result-container");
        const result = document.querySelector(".result");
        const comment = document.querySelector(".comment");
        const restartBtn = document.querySelector(".restart-btn");

    // Constants
        const comments = {
            excellent: "Excellent! Keep it Up",
            veryGood: "Good Job! Well done, keep up improving",
            good: "You tried! You get better practising",
            fair: "Fair! You can do better next time",
            poor: "Poor Result! You need to do better next time"
        };

    // State Variables
        let cachedCategories = [];
        let questions = [];
        let gradeRails = [];
        let score = 0;
        let currentQuestionNumber = 1;
        let clickDisabled = false;
        let revealTimerId = null;
        let nextStepTimerId = null;

// ==========================================
    //Functions
// ==========================================

        const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        function showView(targetView) {
            [startContainer, quizContainer, resultContainer].forEach((view) => {
                view.classList.toggle("inactive", view !== targetView);
            });
        }

        function clearQuizTimers() {
            if (revealTimerId) {
                clearTimeout(revealTimerId);
                revealTimerId = null;
            }
            if (nextStepTimerId) {
                clearTimeout(nextStepTimerId);
                nextStepTimerId = null;
            }
        }

        function resetToHome() {
            clearQuizTimers();

            questions = [];
            gradeRails = [];
            score = 0;
            currentQuestionNumber = 1;
            clickDisabled = false;

            options.replaceChildren();
            gradeRailContainer.replaceChildren();
            questionNumber.textContent = "";
            scoreHtml.textContent = "";
            questionHtml.textContent = "";

            quizMain.classList.remove("no-display");
            backHome.classList.add("no-display");
            startBtn.disabled = false;

            showView(startContainer);
        }

        async function fetchAndCreateCategories() {
            try {
                const resp = await fetch('./category.json');
                const data = await resp.json();
                cachedCategories = data.trivia_categories;

                const categoriesOPElements = cachedCategories.map((cat) => {
                    const newOpElement = document.createElement("option");
                    newOpElement.value = cat.name;
                    newOpElement.textContent = cat.name;
                    return newOpElement;
                });
                categorySelect.append(...categoriesOPElements);
            } catch (e) {
                console.error("Failed to load categories:", e);
            }
        }

        function getCategoryID(categoryName) {
            const category = cachedCategories.find((cat) => cat.name === categoryName);
            return category?.id ?? null;
        }

        function handleFormSubmission(event) {
            event.preventDefault();
            startBtn.disabled = true;

            const { amount, category, difficulty, type } = Object.fromEntries(new FormData(startForm));
            initQuiz(Number(amount) || 10, category, difficulty, type);
        }

        async function initQuiz(amount, category, difficulty, type) {
            try {
                showView(quizContainer);
                questionHtml.textContent = "Loading questions...";

                // 1. Reuse existing token from sessionStorage or fetch a new one
                let token = sessionStorage.getItem("opentdb-token");
                if (!token) {
                    const tokenResp = await fetchFromOpenTDB("https://opentdb.com/api_token.php?command=request");
                    token = tokenResp.token;
                    sessionStorage.setItem("opentdb-token", token);
                }

                // 2. Fetch questions
                const questionResp = await fetchQuestion(token, amount, category, difficulty, type);
                questions = questionResp.results;

                if (questions && questions.length > 0) {
                    gradeRails = questions.map(() => {
                        const gradeRail = document.createElement("div");
                        gradeRail.classList.add("grade-rail");
                        gradeRailContainer.append(gradeRail);
                        return gradeRail;
                    });

                    const firstOptions = [
                        ...questions[0].incorrect_answers,
                        questions[0].correct_answer
                    ].map(decodeURIComponent);

                    questionHtml.textContent = decodeURIComponent(questions[0].question);
                    questionNumber.textContent = `Question ${currentQuestionNumber} of ${questions.length}`;
                    scoreHtml.textContent = `Score: ${score}`;
                    options.replaceChildren(...shuffleAndCreateOption(firstOptions));
                }
            } catch (e) {
                quizMain.classList.add("no-display");
                questionHtml.textContent = `Failed to load trivia questions: ${e.message}.\n\nPlease go back to home and try again.`;
                backHome.classList.remove("no-display");
                backHomeBtn.addEventListener("click", resetToHome);
            } finally {
                startBtn.disabled = false;
            }
        }

        async function fetchFromOpenTDB(url) {
            try {
                const resp = await fetch(url);
                const jsonResp = await resp.json();

                // Passive fallback if OpenTDB rate-limits (HTTP 429 or response_code 5)
                if (resp.status === 429 || jsonResp.response_code === 5) {
                    await sleep(5100);
                    return await fetchFromOpenTDB(url);
                }

                if (!resp.ok) {
                    throw new Error(`HTTP error! Status: ${resp.status}`);
                }

                return jsonResp;
            } catch (e) {
                throw new Error(`Encountered error while trying to reach OpenTDB: ${e.message}`);
            }
        }

        async function resolveInsufficientQuestions(token, amount, category, categoryId, difficulty, type) {
            if (categoryId) {
                const countData = await fetchFromOpenTDB(`https://opentdb.com/api_count.php?category=${categoryId}`);
                const counts = countData.category_question_count;

                if (difficulty && !type) {
                    const maxForDiff = counts[`total_${difficulty}_question_count`];
                    if (maxForDiff > 0 && maxForDiff < amount) {
                        return await fetchQuestion(token, maxForDiff, category, difficulty);
                    }
                } else if (!difficulty && !type && counts.total_question_count > 0 && counts.total_question_count < amount) {
                    return await fetchQuestion(token, counts.total_question_count, category);
                }
            }
            throw new Error(`Not enough questions available for the specified filters (Requested: ${amount}).`);
        }

        async function fetchQuestion(token, amount = 10, category, difficulty, type) {
            if (!token) {
                throw new Error("No Token: Token must not be null.");
            }
            if (amount > 50) {
                throw new Error("Amount Exceeded 50: Number of questions must not exceed 50.");
            }

            const categoryId = category ? getCategoryID(category) : null;
            const params = new URLSearchParams({ amount, token, encode: "url3986" });
            if (categoryId) params.set("category", categoryId);
            if (difficulty) params.set("difficulty", difficulty);
            if (type) params.set("type", type);

            const url = `https://opentdb.com/api.php?${params}`;
            let jsonResp = await fetchFromOpenTDB(url);

            switch (jsonResp.response_code) {
                case 0:
                    return jsonResp;

                case 1:
                    return await resolveInsufficientQuestions(token, amount, category, categoryId, difficulty, type);

                case 2:
                    throw new Error(`Invalid Parameter --- URL: ${url}`);

                case 3: {
                    // Silently fetch a fresh token if the saved one expired after 6 hours
                    sessionStorage.removeItem("opentdb-token");
                    const newTokenResp = await fetchFromOpenTDB("https://opentdb.com/api_token.php?command=request");
                    sessionStorage.setItem("opentdb-token", newTokenResp.token);
                    return await fetchQuestion(newTokenResp.token, amount, category, difficulty, type);
                }

                case 4:
                    await fetchFromOpenTDB(`https://opentdb.com/api_token.php?command=reset&token=${token}`);
                    jsonResp = await fetchFromOpenTDB(url);
                    if (jsonResp.response_code === 0) {
                        return jsonResp;
                    }
                    return await resolveInsufficientQuestions(token, amount, category, categoryId, difficulty, type);

                default:
                    throw new Error(`Unexpected response code: ${jsonResp.response_code}`);
            }
        }

        function shuffle(items) {
            const result = [...items];
            for (let i = result.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [result[i], result[j]] = [result[j], result[i]];
            }
            return result;
        }

        function shuffleAndCreateOption(ops) {
            return shuffle(ops).map((op) => {
                const newOpElement = document.createElement("li");
                newOpElement.textContent = op;
                newOpElement.tabIndex = 0;
                newOpElement.setAttribute("role", "button");
                return newOpElement;
            });
        }

        function handleOptionSelect(target) {
            if (!clickDisabled && target && target.matches("li")) {
                clickDisabled = true;
                const targetOption = target.textContent;
                const correctAnswer = decodeURIComponent(questions[currentQuestionNumber - 1].correct_answer);
                const currentGradeRail = gradeRails[currentQuestionNumber - 1];

                if (targetOption === correctAnswer) {
                    score++;
                    scoreHtml.textContent = `Score: ${score}`;
                    target.classList.add("correct");
                    if (currentGradeRail) {
                        currentGradeRail.classList.add("rail-correct");
                    }
                } else {
                    target.classList.add("wrong");
                    if (currentGradeRail) {
                        currentGradeRail.classList.add("rail-wrong");
                    }
                    const correctOption = [...options.children].find(
                        (child) => child.textContent === correctAnswer
                    );
                    if (correctOption) {
                        revealTimerId = setTimeout(() => correctOption.classList.add("correct"), 300);
                    }
                }

                if (currentQuestionNumber === questions.length) {
                    nextStepTimerId = setTimeout(() => presentResult(), 1500);
                    return;
                }

                nextStepTimerId = setTimeout(() => {
                    currentQuestionNumber++;
                    questionNumber.textContent = `Question ${currentQuestionNumber} of ${questions.length}`;
                    const currentQuiz = questions[currentQuestionNumber - 1];
                    questionHtml.textContent = decodeURIComponent(currentQuiz.question);

                    const nextOptions = shuffleAndCreateOption([
                        ...currentQuiz.incorrect_answers,
                        currentQuiz.correct_answer
                    ].map(decodeURIComponent));

                    options.replaceChildren(...nextOptions);
                    clickDisabled = false;
                }, 2000);
            }
        }

        function presentQuizClick(event) {
            handleOptionSelect(event.target.closest("li"));
        }

        function presentQuizKeydown(event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleOptionSelect(event.target.closest("li"));
            }
        }

        function presentResult() {
            showView(resultContainer);

            result.textContent = `You scored ${score} out of ${questions.length}`;
            const ratio = score / questions.length;
            if (ratio >= 0.8) comment.textContent = comments.excellent;
            else if (ratio >= 0.7) comment.textContent = comments.veryGood;
            else if (ratio >= 0.6) comment.textContent = comments.good;
            else if (ratio >= 0.4) comment.textContent = comments.fair;
            else comment.textContent = comments.poor;
        }


// ==========================================
    // Initialization & Event Listeners
// ==========================================

fetchAndCreateCategories();
startForm.addEventListener("submit", handleFormSubmission);
options.addEventListener("click", presentQuizClick);
options.addEventListener("keydown", presentQuizKeydown);
quitBtn.addEventListener("click", resetToHome);
restartBtn.addEventListener("click", resetToHome);