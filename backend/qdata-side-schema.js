// Sample schema of /root/qdata-side/<course_slug>.js for reference
window.QDATA = {
  title: "Hematology & Oncology",
  sessions: [
    {
      id: "1",
      eyebrow: "Session 1",
      title: "Approach to Anemia & Iron Metabolism",
      color: "teal",
      blurb: "<p>Core principles of microcytic, normocytic, and macrocytic anemias, ferritin interpretation, and hepcidin regulation.</p>"
    },
    {
      id: "2",
      eyebrow: "Session 2",
      title: "Hemostasis, Platelets & Coagulation Disorders",
      color: "navy",
      blurb: "<p>Primary vs. secondary hemostasis, ITP, TTP, Bernard-Soulier syndrome, Glanzmann thrombasthenia, and hemophilia.</p>"
    }
  ],
  questions: [
    {
      id: "q1",
      num: 1,
      session: "1",
      text: "A 29-year-old woman presents with fatigue and pica for ice. Laboratory evaluation reveals Hb 8.9 g/dL, MCV 68 fL, serum ferritin 6 ng/mL, and elevated TIBC. Which of the following is the primary molecular regulator that is <b>suppressed</b> in this patient?",
      opts: [
        "Ferroportin synthesis in duodenal enterocytes",
        "Hepcidin production by hepatocytes",
        "HIF-2alpha transcription in renal peritubular cells",
        "Transferrin receptor-1 (TfR1) expression on erythroblasts"
      ],
      labels: ["A", "B", "C", "D"],
      answer: 1,
      explain: "<p>In <b>iron deficiency anemia (IDA)</b>, hepatic synthesis of <b>hepcidin</b> is suppressed to maximize duodenal iron absorption via ferroportin.</p>",
      lesson: "<p><b>Hepcidin</b> is the master negative regulator of systemic iron homeostasis. High iron or inflammation (IL-6) increases hepcidin, whereas iron deficiency and ineffective erythropoiesis suppress hepcidin.</p>",
      steps: "<p>1. Low MCV + Ferritin &lt; 15 ng/mL confirms Iron Deficiency Anemia.<br>2. Body attempts to absorb more dietary iron.<br>3. Hepcidin normally degrades ferroportin; therefore, hepcidin must be <b>suppressed</b>.</p>",
      flag: "High-Yield Concept",
      traps: [
        "<span class=\"tag\">Exam trap</span>Do not confuse <b>Hepcidin</b> (decreased in IDA, increased in Anemia of Chronic Disease) with <b>TIBC / Transferrin</b> (increased in IDA, decreased in ACD)."
      ],
      exams: [{ name: "Midterm 1402", nums: [1] }, { name: "Final 1401", nums: [4] }, { name: "Comprehensive", nums: [12] }],
      xrefs: ["q2"]
    },
    {
      id: "q2",
      num: 2,
      session: "1",
      text: "A 64-year-old man with severe rheumatoid arthritis has Hb 9.8 g/dL, MCV 78 fL, low serum iron, <b>low TIBC</b>, and serum ferritin of 240 ng/mL. What is the most appropriate initial management for his anemia?",
      opts: [
        "High-dose intravenous iron dextran",
        "Control of the underlying inflammatory disorder",
        "Oral ferrous sulfate 325 mg three times daily",
        "Immediate red blood cell transfusion"
      ],
      labels: ["A", "B", "C", "D"],
      answer: 1,
      explain: "<p>This profile (low serum iron, <b>low TIBC</b>, normal-to-elevated ferritin) is classic for <b>Anemia of Chronic Disease (Anemia of Inflammation)</b>. Treating the underlying inflammatory state lowers IL-6 and hepcidin levels.</p>",
      lesson: "<p>In Anemia of Chronic Disease, IL-6 stimulates hepatic hepcidin release, trapping iron inside macrophages (high ferritin) and reducing circulating transferrin (low TIBC).</p>",
      steps: "",
      flag: "",
      traps: [
        "<span class=\"tag\">Exam trap</span>Oral iron is ineffective in pure Anemia of Chronic Disease because elevated hepcidin blocks duodenal ferroportin."
      ],
      exams: [{ name: "Midterm 1402", nums: [2] }],
      xrefs: ["q1"]
    },
    {
      id: "q3",
      num: 3,
      session: "2",
      text: "A 24-year-old woman presents with fever, confusion, petechiae, hemoglobin 7.8 g/dL with numerous schistocytes on peripheral smear, platelets 18,000/mm³, normal PT/PTT, and creatinine 2.1 mg/dL. Which enzyme deficiency is responsible for this life-threatening condition?",
      opts: [
        "Glycoprotein Ib (GpIb)",
        "ADAMTS13 metalloprotease",
        "Factor VIII coagulant activity",
        "Protein C anticoagulant"
      ],
      labels: ["A", "B", "C", "D"],
      answer: 1,
      explain: "<p><b>Thrombotic Thrombocytopenic Purpura (TTP)</b> is caused by severe deficiency or autoantibody inhibition of <b>ADAMTS13</b>, the metalloprotease that cleaves ultra-large von Willebrand factor (vWF) multimers.</p>",
      lesson: "<p>TTP pentad: Microangiopathic hemolytic anemia (schistocytes), thrombocytopenia, neurologic symptoms, renal insufficiency, and fever. Normal PT/PTT distinguishes TTP/HUS from DIC.</p>",
      steps: "<p>1. Schistocytes + thrombocytopenia + normal PT/PTT = TMA (TTP/HUS).<br>2. Neurologic signs in an adult point to TTP.<br>3. Pathophysiology = ADAMTS13 deficiency. Treatment = Urgent plasma exchange (PEX).</p>",
      flag: "Emergency",
      traps: [
        "<span class=\"tag\">Exam trap</span>Never transfuse platelets in suspected TTP unless there is life-threatening intracranial hemorrhage—platelet transfusion fuels microvascular thrombosis."
      ],
      exams: [{ name: "Midterm 1402", nums: [3] }, { name: "Final 1401", nums: [9] }, { name: "Comprehensive", nums: [19] }],
      xrefs: []
    }
  ]
};
