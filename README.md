Pref is a open source website framework anyone may use to assist in planning certain kinds of events.

The idea is that when you plan an event with for example multiple lectures in the same timeslot and the attendees should be distributed equally,some lectures should have a maximum attendee count or the attendees should be distributed percentage based , each attendee can set a preference value expressing which of these lectures they want to attend how much.
Then an algorithm automatically chooses the ideal distribution of attendees in a way that maximizes the satisfaction of each attendee,while taking into account the previously mentioned 
attendee distribution restrictions.

This is originally intended for use in organization internal events but could possibly be extended to 
events open to the public with a few changes.

Note: the project is in developement but could currently be considered as a working prototype


Pref installation instructions:

-postgres installation

-winget install OpenJS.NodeJS.LTS(installing node.js)

-npm install (installing node dependencies)

-create .env file and give it the needed parameters like ports and data for logging into postgresql (so the program knows what port to use and has read and write access to postgres database)

-npm run setup (to create database and tables)

-npm run dev (to start the backend and database servers)

