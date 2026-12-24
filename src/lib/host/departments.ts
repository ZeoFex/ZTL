/**
 * Colleges, then faculties or schools, then departments, for the schools we have
 * checked. The Host sign-up shows these as three menus. A school missing here, or a
 * department missing from a list, falls back to typing it in.
 *
 * Sources (December 2026): KNUST knust.edu.gh/academics/departments-programmes/departments,
 * University of Ghana ug.edu.gh/congregation/july/units-under-colleges, UCC department
 * lists grouped under its five colleges, UEW uew.edu.gh faculty pages, UDS
 * uds.edu.gh/academics/schools-and-faculties/*, UMaT umat.edu.gh/overview-faculties-and-schools,
 * UPSA upsa.edu.gh faculty pages and annual report 2025.
 *
 * Schools without colleges have one entry with an empty name: the College menu is skipped.
 */
export type SchoolCollege = { name: string; faculties: { name: string; departments: string[] }[] };

export const SCHOOL_STRUCTURE: Record<string, SchoolCollege[]> = {
  "knust.edu.gh": [
    {
      "name": "College of Agriculture and Natural Resources",
      "faculties": [
        {
          "name": "Faculty of Agriculture",
          "departments": [
            "Department of Agricultural Economics, Agribusiness and Extension",
            "Department of Animal Science",
            "Department of Horticulture",
            "Department of Crop and Soil Science"
          ]
        },
        {
          "name": "Faculty of Renewable Natural Resources",
          "departments": [
            "Department of Agroforestry",
            "Department of Fisheries and Watershed Management",
            "Department of Silviculture and Forest Management",
            "Department of Wildlife and Range Management",
            "Department of Wood Science and Technology",
            "Department of Forest Resources Technology"
          ]
        }
      ]
    },
    {
      "name": "College of Art and Built Environment",
      "faculties": [
        {
          "name": "Faculty of Art",
          "departments": [
            "Department of Communication Design",
            "Department of Painting and Sculpture",
            "Department of Indigenous Art and Technology",
            "Department of Industrial Art",
            "Department of Publishing Studies"
          ]
        },
        {
          "name": "Faculty of Built Environment",
          "departments": [
            "Department of Architecture",
            "Department of Construction Technology and Management",
            "Department of Land Economy",
            "Department of Planning"
          ]
        },
        {
          "name": "Faculty of Educational Studies",
          "departments": [
            "Department of Educational Innovations in Science and Technology",
            "Department of Teacher Education"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities and Social Sciences",
      "faculties": [
        {
          "name": "Faculty of Law",
          "departments": [
            "Department of Commercial Law",
            "Department of Private Law",
            "Department of Public Law"
          ]
        },
        {
          "name": "Faculty of Social Sciences",
          "departments": [
            "Department of Economics",
            "Department of English",
            "Department of Geography and Rural Development",
            "Department of History and Political Studies",
            "Department of Modern Languages",
            "Department of Sociology and Social Work",
            "Department of Religious Studies"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Accounting and Finance",
            "Department of Supply Chain and Information Systems",
            "Department of Human Resource and Organisational Development",
            "Department of Marketing and Corporate Strategy",
            "Department of Hospitality and Tourism Studies"
          ]
        }
      ]
    },
    {
      "name": "College of Engineering",
      "faculties": [
        {
          "name": "Faculty of Civil and Geo-Engineering",
          "departments": [
            "Department of Civil Engineering",
            "Department of Geological Engineering",
            "Department of Geomatic Engineering",
            "Department of Petroleum Engineering"
          ]
        },
        {
          "name": "Faculty of Mechanical and Chemical Engineering",
          "departments": [
            "Department of Agricultural and Biosystems Engineering",
            "Department of Chemical Engineering",
            "Department of Materials Engineering",
            "Department of Mechanical Engineering"
          ]
        },
        {
          "name": "Faculty of Electrical and Computer Engineering",
          "departments": [
            "Department of Computer Engineering",
            "Department of Electrical and Electronic Engineering",
            "Department of Telecommunications Engineering"
          ]
        }
      ]
    },
    {
      "name": "College of Health Sciences",
      "faculties": [
        {
          "name": "Faculty of Allied Health Sciences",
          "departments": [
            "Department of Nursing",
            "Department of Sports and Exercise Science",
            "Department of Medical Diagnostics"
          ]
        },
        {
          "name": "School of Medicine and Dentistry",
          "departments": [
            "Department of Anaesthesiology and Intensive Care",
            "Department of Anatomy",
            "Department of Behavioural Sciences",
            "Department of Child Health",
            "Department of Clinical Microbiology",
            "Department of Community Health",
            "Department of Eye, Ear, Nose and Throat",
            "Department of Medicine",
            "Department of Molecular Medicine",
            "Department of Obstetrics and Gynaecology",
            "Department of Pathology",
            "Department of Physiology",
            "Department of Radiology",
            "Department of Surgery",
            "Department of Adult Oral Health",
            "Department of Basic Oral Health",
            "Department of Community Dentistry",
            "Department of Oral Health and Orthodontics",
            "Department of Oral and Maxillofacial Science"
          ]
        },
        {
          "name": "Faculty of Pharmacy and Pharmaceutical Sciences",
          "departments": [
            "Department of Herbal Medicine",
            "Department of Pharmaceutics",
            "Department of Pharmacology",
            "Department of Pharmacognosy",
            "Department of Pharmaceutical Chemistry",
            "Department of Pharmacy Practice"
          ]
        },
        {
          "name": "School of Public Health",
          "departments": [
            "Department of Epidemiology and Biostatistics",
            "Department of Global and International Health",
            "Department of Health Policy, Management and Economics",
            "Department of Health Promotion, Education and Disability",
            "Department of Occupational and Environmental Health",
            "Department of Population, Family and Reproductive Health"
          ]
        },
        {
          "name": "School of Veterinary Medicine",
          "departments": [
            "Department of Veterinary Clinical Studies",
            "Department of Veterinary Anatomy and Physiology",
            "Department of Veterinary Pathobiology",
            "Department of Veterinary Pharmacology and Toxicology",
            "Department of Veterinary Public Health and Epidemiology"
          ]
        }
      ]
    },
    {
      "name": "College of Science",
      "faculties": [
        {
          "name": "Faculty of Biosciences",
          "departments": [
            "Department of Biochemistry and Biotechnology",
            "Department of Environmental Science",
            "Department of Food Science and Technology",
            "Department of Optometry and Visual Science",
            "Department of Theoretical and Applied Biology"
          ]
        },
        {
          "name": "Faculty of Physical and Computational Sciences",
          "departments": [
            "Department of Chemistry",
            "Department of Computer Science",
            "Department of Mathematics",
            "Department of Physics",
            "Department of Statistics and Actuarial Science",
            "Department of Meteorology and Climate Science"
          ]
        }
      ]
    }
  ],
  "ug.edu.gh": [
    {
      "name": "College of Basic and Applied Sciences",
      "faculties": [
        {
          "name": "School of Physical and Mathematical Sciences",
          "departments": [
            "Department of Physics",
            "Department of Mathematics",
            "Department of Statistics",
            "Department of Chemistry",
            "Department of Computer Science",
            "Department of Earth Science"
          ]
        },
        {
          "name": "School of Biological Sciences",
          "departments": [
            "Department of Plant and Environmental Biology",
            "Department of Animal Biology and Conservation Science",
            "Department of Marine and Fisheries Sciences",
            "Department of Biochemistry, Cell and Molecular Biology",
            "Department of Nutrition and Food Science"
          ]
        },
        {
          "name": "School of Agriculture",
          "departments": [
            "Department of Crop Science",
            "Department of Soil Science",
            "Department of Animal Science",
            "Department of Family and Consumer Sciences",
            "Department of Agricultural Economics and Agribusiness",
            "Department of Agricultural Extension"
          ]
        },
        {
          "name": "School of Engineering Sciences",
          "departments": [
            "Department of Computer Engineering",
            "Department of Materials Science and Engineering",
            "Department of Biomedical Engineering",
            "Department of Agricultural Engineering",
            "Department of Food Process Engineering"
          ]
        }
      ]
    },
    {
      "name": "College of Health Sciences",
      "faculties": [
        {
          "name": "School of Medicine and Dentistry",
          "departments": [
            "Department of Anaesthesia",
            "Department of Child Health",
            "Department of Psychiatry",
            "Department of Radiology",
            "Department of Surgery",
            "Department of Obstetrics and Gynaecology",
            "Department of Medicine and Therapeutics",
            "Department of Oral Pathology and Medicine",
            "Department of Biomaterial Sciences",
            "Department of Oral and Maxillofacial Surgery",
            "Department of Oral Biology",
            "Department of Restorative Dentistry",
            "Department of Preventive and Community Dentistry",
            "Department of Orthodontics and Paedodontics"
          ]
        },
        {
          "name": "School of Public Health",
          "departments": [
            "Department of Health Policy, Planning and Management",
            "Department of Epidemiology and Disease Control",
            "Department of Population, Family and Reproductive Health",
            "Department of Community Health",
            "Department of Biological, Environmental and Occupational Health",
            "Department of Social and Behavioural Sciences",
            "Department of Biostatistics"
          ]
        },
        {
          "name": "School of Nursing and Midwifery",
          "departments": [
            "Department of Adult Health",
            "Department of Community Health Nursing",
            "Department of Maternal and Child Health",
            "Department of Research, Education and Administration",
            "Department of Mental Health"
          ]
        },
        {
          "name": "School of Pharmacy",
          "departments": [
            "Department of Pharmaceutical Chemistry",
            "Department of Pharmacy Practice and Clinical Pharmacy",
            "Department of Pharmaceutics and Microbiology",
            "Department of Pharmacognosy and Herbal Medicine",
            "Department of Pharmacology and Toxicology"
          ]
        },
        {
          "name": "School of Biomedical and Allied Health Sciences",
          "departments": [
            "Department of Physiotherapy",
            "Department of Occupational Therapy",
            "Department of Radiography",
            "Department of Medical Laboratory Sciences",
            "Department of Nutrition and Dietetics",
            "Department of Anatomy",
            "Department of Physiology",
            "Department of Medical Biochemistry",
            "Department of Pathology",
            "Department of Medical Microbiology",
            "Department of Haematology",
            "Department of Chemical Pathology",
            "Department of Audiology, Speech and Language"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities",
      "faculties": [
        {
          "name": "Business School",
          "departments": [
            "Department of Accounting",
            "Department of Finance",
            "Department of Marketing",
            "Department of Public Administration and Health Services Management",
            "Department of Operations and Management Information Systems",
            "Department of Organisation and Human Resource Management"
          ]
        },
        {
          "name": "School of Arts",
          "departments": [
            "Department of Study of Religions",
            "Department of Philosophy and Classics",
            "Department of History",
            "Department of Archaeology and Heritage Studies"
          ]
        },
        {
          "name": "School of Languages",
          "departments": [
            "Department of English",
            "Department of French",
            "Department of Modern Languages",
            "Department of Linguistics"
          ]
        },
        {
          "name": "School of Social Sciences",
          "departments": [
            "Department of Economics",
            "Department of Political Science",
            "Department of Sociology",
            "Department of Geography and Resource Development",
            "Department of Social Work",
            "Department of Psychology"
          ]
        },
        {
          "name": "School of Performing Arts",
          "departments": [
            "Department of Dance Studies",
            "Department of Theatre Arts",
            "Department of Music"
          ]
        }
      ]
    },
    {
      "name": "College of Education",
      "faculties": [
        {
          "name": "School of Information and Communication Studies",
          "departments": [
            "Department of Information Studies",
            "Department of Communication Studies"
          ]
        },
        {
          "name": "School of Education and Leadership",
          "departments": [
            "Department of Educational Studies and Leadership",
            "Department of Physical Education and Sports Studies",
            "Department of Teacher Education"
          ]
        },
        {
          "name": "School of Continuing and Distance Education",
          "departments": [
            "Department of Distance Education",
            "Department of Adult Education and Human Resource Studies"
          ]
        }
      ]
    }
  ],
  "ucc.edu.gh": [
    {
      "name": "College of Agriculture and Natural Sciences",
      "faculties": [
        {
          "name": "School of Physical Sciences",
          "departments": [
            "Department of Physics",
            "Department of Mathematics",
            "Department of Statistics",
            "Department of Chemistry",
            "Department of Computer Science and Information Technology",
            "Department of Laboratory Technology"
          ]
        },
        {
          "name": "School of Biological Sciences",
          "departments": [
            "Department of Molecular Biology and Biotechnology",
            "Department of Fisheries and Aquatic Sciences",
            "Department of Environmental Science",
            "Department of Conservation Biology and Entomology",
            "Department of Forensic Sciences",
            "Department of Biochemistry"
          ]
        },
        {
          "name": "School of Agriculture",
          "departments": [
            "Department of Soil Science",
            "Department of Crop Science",
            "Department of Animal Science",
            "Department of Agricultural Engineering",
            "Department of Agricultural Economics and Extension"
          ]
        }
      ]
    },
    {
      "name": "College of Education Studies",
      "faculties": [
        {
          "name": "Faculty of Educational Foundations",
          "departments": [
            "Department of Basic Education",
            "Department of Education and Psychology",
            "Department of Guidance and Counselling"
          ]
        },
        {
          "name": "Faculty of Humanities and Social Sciences Education",
          "departments": [
            "Department of Arts Education",
            "Department of Business and Social Sciences Education"
          ]
        },
        {
          "name": "Faculty of Science and Technology Education",
          "departments": [
            "Department of Health, Physical Education and Recreation",
            "Department of Mathematics and ICT Education",
            "Department of Science Education",
            "Department of Vocational and Technical Education"
          ]
        }
      ]
    },
    {
      "name": "College of Humanities and Legal Studies",
      "faculties": [
        {
          "name": "Faculty of Arts",
          "departments": [
            "Department of Theatre and Film Studies",
            "Department of Religion and Human Values",
            "Department of Music and Dance",
            "Department of History",
            "Department of Ghanaian Languages and Linguistics",
            "Department of French",
            "Department of English",
            "Department of Communication Studies",
            "Department of Classics and Philosophy"
          ]
        },
        {
          "name": "Faculty of Social Sciences",
          "departments": [
            "Department of Sociology and Anthropology",
            "Department of Population and Health",
            "Department of Hospitality and Tourism Management",
            "Department of Geography and Regional Planning",
            "Department of Economics"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Management",
            "Department of Accounting",
            "Department of Finance",
            "Department of Marketing and Supply Chain Management",
            "Department of Human Resource Management"
          ]
        },
        {
          "name": "Faculty of Law",
          "departments": [
            "Department of Law"
          ]
        }
      ]
    },
    {
      "name": "College of Health and Allied Sciences",
      "faculties": [
        {
          "name": "School of Medical Sciences",
          "departments": [
            "Department of Anaesthesia and Pain Management",
            "Department of Anatomy and Cell Biology",
            "Department of Medical Biochemistry and Molecular Biology",
            "Department of Obstetrics, Gynaecology and Fetal Medicine",
            "Department of Internal Medicine and Therapeutics",
            "Department of Chemical Pathology",
            "Department of Community Medicine",
            "Department of Medical Education and Information Technology",
            "Department of Microbiology and Immunology",
            "Department of Pharmacology",
            "Department of Paediatrics",
            "Department of Morbid Anatomy and Histopathology",
            "Department of Surgery",
            "Department of Psychological Medicine and Mental Health",
            "Department of Physiology"
          ]
        },
        {
          "name": "School of Nursing and Midwifery",
          "departments": [
            "Department of Adult Health",
            "Department of Mental Health",
            "Department of Maternal and Child Health",
            "Department of Public Health"
          ]
        },
        {
          "name": "School of Allied Health Sciences",
          "departments": [
            "Department of Sports Science",
            "Department of Biomedical Sciences",
            "Department of Physician Assistant Studies",
            "Department of Nutrition and Dietetics",
            "Department of Medical Laboratory Technology",
            "Department of Medical Imaging",
            "Department of Health Information Management",
            "Department of Optometry"
          ]
        }
      ]
    }
  ],
  "uew.edu.gh": [
    {
      "name": "",
      "faculties": [
        {
          "name": "Faculty of Applied Behavioural Sciences in Education",
          "departments": [
            "Department of Counselling Psychology",
            "Department of Early Childhood Education",
            "Department of Special Education"
          ]
        },
        {
          "name": "Faculty of Foreign Languages Education",
          "departments": [
            "Department of Applied Linguistics",
            "Department of English Education",
            "Department of French Education"
          ]
        },
        {
          "name": "Faculty of Ghanaian Languages Education",
          "departments": [
            "Department of Akan-Nzema Education",
            "Department of Ewe Education",
            "Department of Ga-Dangme Education",
            "Department of Gur-Gonja Education"
          ]
        },
        {
          "name": "Faculty of Health, Allied Sciences and Home Economics Education",
          "departments": [
            "Department of Clothing and Textiles Education",
            "Department of Environmental Health and Sanitation Education",
            "Department of Family Life Management Education",
            "Department of Food and Nutrition Education",
            "Department of Health Administration Education",
            "Department of Health, Physical Education, Recreation and Sports",
            "Department of Integrated Home Economics Education"
          ]
        },
        {
          "name": "Faculty of Liberal and Social Studies Education",
          "departments": [
            "Department of Social Studies Education"
          ]
        },
        {
          "name": "Faculty of Science Education",
          "departments": [
            "Department of Agricultural Science Education and Environmental Science",
            "Department of Biology Education",
            "Department of Chemistry Education",
            "Department of Environmental Science Education",
            "Department of Information and Communication Technology",
            "Department of Integrated Science Education",
            "Department of Mathematics Education",
            "Department of Physics Education"
          ]
        },
        {
          "name": "Faculty of Social Sciences Education",
          "departments": [
            "Department of Economics Education",
            "Department of Geography Education",
            "Department of History Education",
            "Department of Political Science Education"
          ]
        },
        {
          "name": "Institute for Teacher Education and Continuing Professional Development",
          "departments": [
            "Department of Assessment and Quality Assurance",
            "Department of Continuing Professional Development",
            "Department of Internship and Supported Teaching in Schools"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Accounting",
            "Department of Applied Finance and Policy Management",
            "Department of Management Sciences",
            "Department of Marketing and Entrepreneurship",
            "Department of Procurement and Supply Chain Management"
          ]
        },
        {
          "name": "School of Communication and Media Studies",
          "departments": [
            "Department of Communication Instruction",
            "Department of Development Communication",
            "Department of Journalism and Media Studies",
            "Department of Strategic Communication"
          ]
        },
        {
          "name": "School of Creative Arts",
          "departments": [
            "Department of Art Education",
            "Department of Graphic Design",
            "Department of Music Education",
            "Department of Textiles and Fashion Education",
            "Department of Theatre Arts"
          ]
        },
        {
          "name": "School of Education and Life-Long Learning",
          "departments": [
            "Department of Basic Education",
            "Department of Educational Foundations",
            "Department of Educational Management and Administration Education"
          ]
        }
      ]
    }
  ],
  "uds.edu.gh": [
    {
      "name": "",
      "faculties": [
        {
          "name": "Faculty of Agriculture, Food and Consumer Sciences",
          "departments": [
            "Department of Agribusiness",
            "Department of Agricultural and Food Economics",
            "Department of Agricultural Biotechnology",
            "Department of Agricultural Innovation Communication",
            "Department of Agricultural Mechanization and Irrigation Technology",
            "Department of Agricultural Science Education",
            "Department of Animal Science",
            "Department of Crop Science",
            "Department of Family and Consumer Science",
            "Department of Food Science and Technology",
            "Department of Food Security and Climate Change",
            "Department of Horticulture",
            "Department of Soil Science"
          ]
        },
        {
          "name": "Faculty of Bioscience",
          "departments": [
            "Department of Aquaculture and Fisheries Sciences",
            "Department of Biochemistry",
            "Department of Biological Sciences",
            "Department of Biotechnology and Molecular Biology",
            "Department of Forensic Sciences",
            "Department of Microbiology"
          ]
        },
        {
          "name": "Faculty of Communication and Media Studies",
          "departments": [
            "Department of Communication, Innovation and Technology",
            "Department of History",
            "Department of Journalism and Media Studies",
            "Department of Languages",
            "Department of Politics and Governance",
            "Department of Public Relations and Advertising",
            "Department of Sociology and Anthropology",
            "Department of Theatre and Performing Arts"
          ]
        },
        {
          "name": "Faculty of Education",
          "departments": [
            "Department of Basic Education Studies",
            "Department of Business Education",
            "Department of Educational Foundations Studies",
            "Department of Educational Management and Policy Studies",
            "Department of Health Science Education",
            "Department of Humanities and Social Science Education",
            "Department of Mathematics and ICT Education",
            "Department of Science Education"
          ]
        },
        {
          "name": "Faculty of Industrial Arts and Technology",
          "departments": [
            "Department of Creative Design and Technology"
          ]
        },
        {
          "name": "Faculty of Law",
          "departments": [
            "Law"
          ]
        },
        {
          "name": "Faculty of Natural Resources and Environment",
          "departments": [
            "Department of Biodiversity Conservation and Management",
            "Department of Ecotourism and Hospitality Management",
            "Department of Environment and Sustainability Sciences",
            "Department of Forestry and Forest Resources Management",
            "Department of Natural Resources and Geo-information Sciences"
          ]
        },
        {
          "name": "Faculty of Physical Sciences",
          "departments": [
            "Department of Chemical Sciences",
            "Department of Computer Science",
            "Department of Mathematics",
            "Department of Physics",
            "Department of Statistics"
          ]
        },
        {
          "name": "Faculty of Social Sciences",
          "departments": [
            "Department of Geography and Human Development",
            "Department of History and Diaspora Studies",
            "Department of Political Science",
            "Department of Psychology",
            "Department of Religion and Philosophy",
            "Department of Sociology and Social Work"
          ]
        },
        {
          "name": "Faculty of Sustainable Development Studies",
          "departments": [
            "Department of Community Development Studies",
            "Department of Development Management and Policy Studies",
            "Department of Peace and Security Studies",
            "Department of Planning and Land Administration",
            "Department of Sustainable Development Studies"
          ]
        },
        {
          "name": "School of Allied Health Sciences",
          "departments": [
            "Department of Biomedical Laboratory Sciences",
            "Department of Clinical Chemistry",
            "Department of Dietetics",
            "Department of Haematology",
            "Department of Histology and Histotechnology",
            "Department of Immunology and Immunodiagnostics",
            "Department of Infectious Diseases",
            "Department of Medical Physics and Imaging",
            "Department of Nutritional Sciences"
          ]
        },
        {
          "name": "School of Business",
          "departments": [
            "Department of Accounting",
            "Department of Business Analytics and Management Information Systems",
            "Department of Finance",
            "Department of Human Resource and Organisational Development",
            "Department of Marketing and Entrepreneurship",
            "Department of Procurement and Supply Chain Management",
            "Department of Public and Health Services Administration"
          ]
        },
        {
          "name": "School of Dentistry",
          "departments": [
            "Department of Adult Oral Health",
            "Department of Basic and Diagnostic Oral Health Sciences",
            "Department of Child Oral Health and Orthodontics",
            "Department of Community and Preventive Dentistry",
            "Department of Oral and Maxillofacial Sciences"
          ]
        },
        {
          "name": "School of Economics",
          "departments": [
            "Department of Applied Economics",
            "Department of Economics"
          ]
        },
        {
          "name": "School of Engineering",
          "departments": [
            "Department of Agricultural Engineering",
            "Department of Environment, Water and Waste Engineering",
            "Department of Geological Engineering",
            "Department of Mechanical and Industrial Engineering"
          ]
        },
        {
          "name": "School of Medicine",
          "departments": [
            "Department of Anaesthesiology and Intensive Care",
            "Department of Anatomy",
            "Department of Biochemistry and Molecular Medicine",
            "Department of Clinical Microbiology",
            "Department of Clinical Psychology",
            "Department of Community Health and Preventive Medicine",
            "Department of Dentistry",
            "Department of Eye, Ear, Nose and Throat",
            "Department of Family Medicine",
            "Department of Health Professions Education and Innovative Learning",
            "Department of Internal Medicine and Therapeutics",
            "Department of Medical Research and Innovation",
            "Department of Obstetrics and Gynaecology",
            "Department of Ophthalmology",
            "Department of Paediatrics and Child Health",
            "Department of Pathology",
            "Department of Pharmacy",
            "Department of Physician Assistant Studies",
            "Department of Physiology and Biophysics",
            "Department of Psychiatry",
            "Department of Radiology",
            "Department of Surgery"
          ]
        },
        {
          "name": "School of Nursing and Midwifery",
          "departments": [
            "Department of Advanced Nursing Practice",
            "Department of General Nursing",
            "Department of Mental Health Nursing",
            "Department of Midwifery and Women's Health",
            "Department of Paediatric Nursing",
            "Department of Preventive Health Nursing"
          ]
        },
        {
          "name": "School of Pharmacy and Pharmaceutical Sciences",
          "departments": [
            "Department of Pharmaceutical Chemistry",
            "Department of Pharmaceutics and Microbiology",
            "Department of Pharmacognosy and Herbal Medicine",
            "Department of Pharmacology and Toxicology",
            "Department of Pharmacy Practice"
          ]
        },
        {
          "name": "School of Public Health",
          "departments": [
            "Department of Environmental and Occupational Health",
            "Department of Epidemiology, Biostatistics and Disease Control",
            "Department of Global and International Health",
            "Department of Health Services, Policy, Planning, Management and Economics",
            "Department of Population and Reproductive Health",
            "Department of Social and Behavioural Change"
          ]
        },
        {
          "name": "School of Veterinary Sciences",
          "departments": [
            "Department of Companion Animal Husbandry and Health",
            "Department of Veterinary Basic Sciences",
            "Department of Veterinary Medicine",
            "Department of Veterinary Nursing"
          ]
        }
      ]
    }
  ],
  "upsa.edu.gh": [
    {
      "name": "",
      "faculties": [
        {
          "name": "Faculty of Accounting and Finance",
          "departments": [
            "Department of Accounting",
            "Department of Banking and Finance",
            "Department of Economics and Actuarial Science"
          ]
        },
        {
          "name": "Faculty of Information Technology and Communication Studies",
          "departments": [
            "Department of Communication Studies",
            "Department of Information Technology"
          ]
        },
        {
          "name": "Faculty of Management Studies",
          "departments": [
            "Department of Business Administration",
            "Department of Marketing"
          ]
        },
        {
          "name": "UPSA Law School",
          "departments": [
            "Department of Private Law",
            "Department of Public Law"
          ]
        }
      ]
    }
  ],
  "umat.edu.gh": [
    {
      "name": "",
      "faculties": [
        {
          "name": "Faculty of Computing and Mathematical Sciences",
          "departments": [
            "Department of Computer Science and Engineering",
            "Department of Mathematical Sciences",
            "Department of Cyber Security and Information Systems"
          ]
        },
        {
          "name": "Faculty of Engineering",
          "departments": [
            "Department of Mechanical Engineering",
            "Department of Electrical and Electronic Engineering",
            "Department of Renewable Energy Engineering"
          ]
        },
        {
          "name": "Faculty of Geosciences and Environmental Studies",
          "departments": [
            "Department of Geological Engineering",
            "Department of Geomatic Engineering",
            "Department of Environmental and Safety Engineering"
          ]
        },
        {
          "name": "Faculty of Integrated Management Science",
          "departments": [
            "Department of Technical Communication",
            "Department of Management Studies"
          ]
        },
        {
          "name": "Faculty of Mining and Minerals Technology",
          "departments": [
            "Department of Mining Engineering",
            "Department of Minerals Engineering"
          ]
        },
        {
          "name": "School of Petroleum Studies",
          "departments": [
            "Department of Petroleum and Natural Gas Engineering",
            "Department of Petroleum Geosciences and Engineering",
            "Department of Chemical and Petrochemical Engineering"
          ]
        },
        {
          "name": "School of Railways and Infrastructure Development",
          "departments": [
            "Department of Geological, Environmental and Safety Engineering",
            "Department of Geomatic and Civil Engineering",
            "Department of Computing and Data Analytics",
            "Department of Mechanical and Electrical Engineering"
          ]
        }
      ]
    }
  ]
};

/** Other email domains of the same school. */
const SAME_SCHOOL: Record<string, string> = { "upsamail.edu.gh": "upsa.edu.gh" };

export function schoolStructure(schoolDomain: string | null | undefined) {
  if (!schoolDomain) return null;
  return SCHOOL_STRUCTURE[SAME_SCHOOL[schoolDomain] ?? schoolDomain] ?? null;
}

/** Finds where a typed department sits, so older accounts open with the menus filled in. */
export function locateDepartment(schoolDomain: string | null | undefined, department: string) {
  const want = department.trim().toLowerCase();
  if (!want) return null;
  const hits: { college: string; faculty: string; department: string }[] = [];
  for (const c of schoolStructure(schoolDomain) ?? []) {
    for (const f of c.faculties) {
      const d = f.departments.find((x) => x.toLowerCase() === want);
      if (d) hits.push({ college: c.name, faculty: f.name, department: d });
    }
  }
  return hits.length === 1 ? hits[0] : null;
}
