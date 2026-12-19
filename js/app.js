
/* =========================================================
   ACTIVE SG EASYFIND
   APPLICATION CONTROLLER

   Questionnaire flow:
   1. Welcome
   2. Select preferred venue
   3. Choose Assessment or Group Exercise Class

   Assessment:
   - Body Composition Assessment
   - STRENGTH 2 Assessment
   - PERFORM 2 Assessment

   Group Exercise Class:
   - Are you a senior?
       Yes -> CALM 1 / CALM 2
       No  -> Build muscle or Cardio / HIIT

   Availability:
   - Manual ActiveSG availability confirmation
========================================================= */

(() => {

    "use strict";


    // =====================================================
    // 1. LOAD APPLICATION MODULES
    // =====================================================

    const Data = window.EasyFindData;
    const Matcher = window.EasyFindMatcher;
    const UI = window.EasyFindUI;


    if (!Data || !Matcher || !UI) {

        console.error(
            "EasyFind modules failed to initialise.",
            {
                EasyFindData: !!Data,
                EasyFindMatcher: !!Matcher,
                EasyFindUI: !!UI
            }
        );

        return;

    }


    // =====================================================
    // 2. APPLICATION STATE
    // =====================================================

    const state = {

        selectedLocation: null,

        recommendation: null,

        currentStep: "welcome"

    };


    // =====================================================
    // 3. RESET AND RESTART
    // =====================================================

    function resetState() {

        state.selectedLocation = null;

        state.recommendation = null;

        state.currentStep = "welcome";

    }


    function restart() {

        resetState();

        UI.renderWelcome(start);

    }


    // =====================================================
    // 4. START APPLICATION
    // =====================================================

    function start() {

        state.currentStep = "location";

        showLocation();

    }


    // =====================================================
    // 5. LOCATION SELECTION
    // =====================================================

    function showLocation() {

        state.currentStep = "location";

        UI.renderLocation(

            Data.LOCATIONS,

            state.selectedLocation,

            {

                select(id) {

                    state.selectedLocation = id;

                    showLocation();

                },


                continue() {

                    if (!state.selectedLocation) {

                        alert(
                            "Please select your preferred location."
                        );

                        return;

                    }

                    showInterestOptions();

                },


                back() {

                    UI.renderWelcome(start);

                }

            }

        );

    }


    // =====================================================
    // 6. FIRST QUESTION: ASSESSMENT OR GROUP EXERCISE?
    // =====================================================

    function showInterestOptions() {

        state.currentStep = "interest";

        const options = [

            {

                id: "assessment",

                title: "Assessment",

                description:
                    "I want to understand my body composition, strength or sports performance."

            },

            {

                id: "groupClass",

                title: "Group exercise class",

                description:
                    "I want to participate in a structured group workout."

            }

        ];


        UI.renderChoiceScreen(

            "What are you interested in?",

            "Choose whether you would like to attend an assessment or a group exercise class.",

            options,

            {

                select(optionId) {

                    if (optionId === "assessment") {

                        showAssessmentOptions();

                        return;

                    }


                    if (optionId === "groupClass") {

                        showSeniorQuestion();

                    }

                },


                back: showLocation,

                restart

            }

        );

    }


    // =====================================================
    // 7. ASSESSMENT OPTIONS
    // =====================================================

    function showAssessmentOptions() {

        state.currentStep = "assessment";

        UI.renderChoiceScreen(

            "What would you like to learn more about?",

            "Choose the type of assessment that interests you.",

            Data.ASSESSMENT_OPTIONS,

            {

                select(optionId) {

                    state.recommendation =
                        Matcher.getAssessmentRecommendation(optionId);

                    showRecommendation();

                },


                back: showInterestOptions,

                restart

            }

        );

    }


    // =====================================================
    // 8. GROUP EXERCISE: ARE YOU A SENIOR?
    // =====================================================

    function showSeniorQuestion() {

        state.currentStep = "senior";

        UI.renderQuestion(

            Data.QUESTIONS.senior,

            {

                answer(answer) {

                    // Senior users are recommended CALM.

                    if (answer === true) {

                        state.recommendation =
                            Matcher.getSeniorRecommendation(true);

                        showRecommendation();

                        return;

                    }


                    // Non-senior users proceed to fitness goals.

                    showGroupOptions();

                },


                back: showInterestOptions,

                restart

            }

        );

    }


    // =====================================================
    // 9. GROUP EXERCISE: FITNESS GOALS
    // =====================================================

    function showGroupOptions() {

        state.currentStep = "groupClass";

        UI.renderChoiceScreen(

            "What are your fitness goals?",

            "Choose the type of group exercise class you would like to try.",

            Data.GROUP_CLASS_OPTIONS,

            {

                select(optionId) {

                    state.recommendation =
                        Matcher.getGroupRecommendation(optionId);

                    showRecommendation();

                },


                back: showSeniorQuestion,

                restart

            }

        );

    }


    // =====================================================
    // 10. CHECK WHETHER MANUAL AVAILABILITY IS REQUIRED
    // =====================================================

    function requiresManualAvailabilityCheck(recommendation) {

        if (!recommendation) {

            return false;

        }

        const programmes = recommendation.programmes || [];

        return programmes.some(programme =>

            /strength\s*1|strength\s*2.*foundation/i.test(
                programme
            )

        );

    }


    // =====================================================
    // 11. DISPLAY RECOMMENDATION
    // =====================================================

    function showRecommendation() {

        if (!state.recommendation) {

            showNoRecommendation();

            return;

        }


        // Strength group recommendations require manual checking.

        if (
            requiresManualAvailabilityCheck(
                state.recommendation
            )
        ) {

            showStrengthAvailabilityCheck();

            return;

        }


        displayRecommendation();

    }


    // =====================================================
    // 12. MANUAL STRENGTH AVAILABILITY CHECK
    // =====================================================

    function showStrengthAvailabilityCheck() {

        state.currentStep = "checkingAvailability";

        const location = Data.LOCATIONS.find(
            item => item.id === state.selectedLocation
        );


        if (!location) {

            console.error(
                "Selected location could not be found."
            );

            showLocation();

            return;

        }


        const searchUrl = Matcher.getSearchUrl(
            state.recommendation,
            state.selectedLocation
        );


        UI.renderChoiceScreen(

            "Check programme availability",

            "Please check the ActiveSG listings for " +
                location.name +
                ". Are either of the recommended strength programmes available?",

            [

                {

                    id: "available",

                    title: "Yes, at least one is available",

                    description:
                        "I found STRENGTH 1 or STRENGTH 2: FOUNDATION STRENGTH."

                },

                {

                    id: "none",

                    title: "Neither programme is available",

                    description:
                        "I could not find either recommended strength programme."

                }

            ],

            {

                select(optionId) {

                    if (optionId === "available") {

                        displayRecommendation();

                        return;

                    }


                    if (optionId === "none") {

                        showFullyBooked();

                    }

                },


                back: showGroupOptions,

                restart

            }

        );


        // Create ActiveSG search button.

        const screen = document.getElementById("screen");

        if (!screen) {

            console.error(
                "Application screen could not be found."
            );

            return;

        }


        const searchButton = document.createElement("button");

        searchButton.type = "button";

        searchButton.className = "primary-button";

        searchButton.textContent = "Open ActiveSG to check";


        searchButton.addEventListener("click", () => {

            window.open(
                searchUrl,
                "_blank",
                "noopener,noreferrer"
            );

        });


        // Safely insert button before the options.

        const choiceContainer = screen.querySelector(
            ".follow-up-options"
        );


        if (
            choiceContainer &&
            choiceContainer.parentNode
        ) {

            choiceContainer.parentNode.insertBefore(
                searchButton,
                choiceContainer
            );

        } else {

            screen.appendChild(searchButton);

        }

    }


    // =====================================================
    // 13. DISPLAY RECOMMENDATION CARD
    // =====================================================

    function displayRecommendation() {

        const location = Data.LOCATIONS.find(
            item => item.id === state.selectedLocation
        );


        if (!location) {

            console.error(
                "Selected location could not be found."
            );

            showLocation();

            return;

        }


        const searchUrl = Matcher.getSearchUrl(
            state.recommendation,
            state.selectedLocation
        );


        state.currentStep = "recommendation";


        UI.renderRecommendation(

            state.recommendation,

            location,

            searchUrl,

            {

                openSearch(url) {

                    window.open(
                        url,
                        "_blank",
                        "noopener,noreferrer"
                    );

                },


                restart

            }

        );

    }


    // =====================================================
    // 14. RECOMMENDED PROGRAMMES UNAVAILABLE
    // =====================================================

    function showFullyBooked() {

        state.currentStep = "fullyBooked";

        const location = Data.LOCATIONS.find(
            item => item.id === state.selectedLocation
        );


        const locationName = location
            ? location.name
            : "your selected venue";


        const programmeName =
            "STRENGTH 1 and STRENGTH 2: FOUNDATION STRENGTH";


        if (
            typeof UI.renderFullyBooked !== "function"
        ) {

            console.error(
                "renderFullyBooked() is missing from ui-renderer.js."
            );

            return;

        }


        UI.renderFullyBooked(

            programmeName + " at " + locationName,

            {

                openSearch() {

                    const searchUrl = Matcher.getSearchUrl(
                        state.recommendation,
                        state.selectedLocation
                    );


                    window.open(
                        searchUrl,
                        "_blank",
                        "noopener,noreferrer"
                    );

                },


                restart

            }

        );

    }


    // =====================================================
    // 15. NO RECOMMENDATION SCREEN
    // =====================================================

    function showNoRecommendation() {

        state.currentStep = "noRecommendation";

        UI.renderNoRecommendation(

            {

                openSearch() {

                    window.open(
                        Data.CONFIG.ACTIVESG_BASE_URL,
                        "_blank",
                        "noopener,noreferrer"
                    );

                },


                restart

            }

        );

    }


    // =====================================================
    // 16. INITIALISE APPLICATION
    // =====================================================

    function initialise() {

        console.log(
            "ActiveSG EasyFind initialised successfully."
        );

        UI.renderWelcome(start);

    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialise,
            { once: true }
        );

    } else {

        initialise();

    }


})();
