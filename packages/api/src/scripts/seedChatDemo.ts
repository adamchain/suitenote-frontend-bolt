/**
 * Seed script to create demo chat channels and messages
 * Run with: npx ts-node src/scripts/seedChatDemo.ts
 */

import mongoose from 'mongoose';
import { config } from '../config';
import { UserModel } from '../models/schemas/user.schema';
import { ChatChannel, ChatMessage } from '../models/schemas/chatChannel.schema';

const TARGET_EMAIL = 'achain123@gmail.com';

// Sample team members to create
const TEAM_MEMBERS = [
  { firstName: 'Sarah', lastName: 'Johnson', email: 'sarah.johnson@example.com' },
  { firstName: 'Mike', lastName: 'Chen', email: 'mike.chen@example.com' },
  { firstName: 'Emily', lastName: 'Davis', email: 'emily.davis@example.com' },
  { firstName: 'James', lastName: 'Wilson', email: 'james.wilson@example.com' },
  { firstName: 'Lisa', lastName: 'Anderson', email: 'lisa.anderson@example.com' },
];

// Sample channels
const CHANNELS = [
  { name: 'general', description: 'General discussions and announcements', type: 'public' as const },
  { name: 'sales', description: 'Sales team discussions', type: 'public' as const },
  { name: 'support', description: 'Customer support coordination', type: 'public' as const },
  { name: 'random', description: 'Off-topic conversations', type: 'public' as const },
  { name: 'leadership', description: 'Leadership team only', type: 'private' as const },
];

// Sample conversations for each channel
const CONVERSATIONS: Record<string, string[]> = {
  general: [
    "Good morning everyone! Hope you all had a great weekend.",
    "Morning! Ready for another productive week.",
    "Don't forget we have the all-hands meeting at 2pm today.",
    "Thanks for the reminder! I'll be there.",
    "Has anyone seen the new product roadmap? Really exciting stuff!",
    "Yes! The Q2 features look amazing.",
    "Quick update: the new client portal is now live! 🎉",
    "Awesome work team! This is a huge milestone.",
    "Congrats to everyone who worked on this!",
    "Let's celebrate with lunch on Friday!",
  ],
  sales: [
    "Just closed a big deal with Acme Corp! $50k ARR 🎉",
    "Amazing work! What was the key to winning them over?",
    "They loved our customer support response times.",
    "That's great feedback. I'll share this with the support team.",
    "Anyone have experience with enterprise healthcare clients?",
    "I do! Happy to share some tips. Let's schedule a call.",
    "Pipeline review is tomorrow at 10am. Please update your deals.",
    "Updated! Looking forward to discussing Q2 targets.",
    "New lead came in from the webinar - looks promising!",
    "I'll follow up with them today.",
  ],
  support: [
    "Heads up: we're seeing increased ticket volume today.",
    "I can help out - just finished my queue.",
    "Thanks! Mainly questions about the new billing feature.",
    "I'll put together a quick FAQ doc for that.",
    "Great idea. That'll help everyone.",
    "Customer from ABC Inc is really happy with our response time!",
    "That's awesome to hear! They were frustrated last month.",
    "Consistent follow-up made the difference.",
    "New knowledge base article is up for the integration issues.",
    "Perfect timing - just got a ticket about that!",
  ],
  random: [
    "Anyone watching the game tonight?",
    "Definitely! Should be a good one.",
    "I'm bringing snacks to the office watch party!",
    "Count me in! 🍿",
    "Has anyone tried that new coffee place downtown?",
    "Yes! Their cold brew is amazing.",
    "Adding it to my list for tomorrow morning.",
    "Happy Friday everyone! Any weekend plans?",
    "Hiking with the family! Weather looks perfect.",
    "Nice! Enjoy the outdoors! 🏔️",
  ],
  leadership: [
    "Q1 results are in - we exceeded targets by 15%!",
    "Fantastic news! The team really delivered.",
    "Let's discuss recognition plans at our next sync.",
    "Agreed. They deserve proper acknowledgment.",
    "Budget review is scheduled for Thursday.",
    "I'll have the projections ready by Wednesday.",
    "We should also discuss the expansion plans.",
    "Yes, I've prepared some market analysis for that.",
    "Looking forward to the strategic planning session.",
    "It's going to be an exciting Q2!",
  ],
};

async function seedChatDemo() {
  console.log('Connecting to database...');
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  try {
    // Find the target user
    const targetUser = await UserModel.findOne({ email: TARGET_EMAIL.toLowerCase() });
    if (!targetUser) {
      throw new Error(`User with email ${TARGET_EMAIL} not found. Please create the user first.`);
    }

    console.log(`Found user: ${targetUser.firstName} ${targetUser.lastName}`);
    const organizationId = targetUser.organizationId;

    // Check if chat data already exists
    const existingChannels = await ChatChannel.countDocuments({ organizationId });
    if (existingChannels > 0) {
      console.log('Chat data already exists. Clearing existing data...');
      await ChatMessage.deleteMany({ organizationId });
      await ChatChannel.deleteMany({ organizationId });
      console.log('Existing chat data cleared.');
    }

    // Create or find team members
    console.log('Creating team members...');
    const teamMemberIds: mongoose.Types.ObjectId[] = [targetUser._id as mongoose.Types.ObjectId];

    for (const member of TEAM_MEMBERS) {
      let user = await UserModel.findOne({
        organizationId,
        email: member.email.toLowerCase()
      });

      if (!user) {
        user = await UserModel.create({
          organizationId,
          email: member.email.toLowerCase(),
          firstName: member.firstName,
          lastName: member.lastName,
          passwordHash: 'TempPassword123!',
          roleId: targetUser.roleId,
          locationIds: [],
          status: 'active',
        });
        console.log(`  Created user: ${member.firstName} ${member.lastName}`);
      } else {
        console.log(`  Found existing user: ${member.firstName} ${member.lastName}`);
      }
      teamMemberIds.push(user._id as mongoose.Types.ObjectId);
    }

    // Create channels
    console.log('Creating channels...');
    const channelMap = new Map<string, mongoose.Types.ObjectId>();

    for (const channelData of CHANNELS) {
      const channel = await ChatChannel.create({
        organizationId,
        name: channelData.name,
        description: channelData.description,
        type: channelData.type,
        members: teamMemberIds,
        createdBy: targetUser._id,
        isArchived: false,
        lastMessageAt: new Date(),
      });
      channelMap.set(channelData.name, channel._id as mongoose.Types.ObjectId);
      console.log(`  Created channel: #${channelData.name}`);
    }

    // Create direct message channels
    console.log('Creating direct message channels...');
    for (let i = 1; i < Math.min(4, teamMemberIds.length); i++) {
      const otherUser = await UserModel.findById(teamMemberIds[i]);
      if (otherUser) {
        const dmChannel = await ChatChannel.create({
          organizationId,
          name: `DM with ${otherUser.firstName}`,
          type: 'direct',
          members: [targetUser._id, teamMemberIds[i]],
          createdBy: targetUser._id,
          isArchived: false,
          lastMessageAt: new Date(),
        });
        channelMap.set(`dm-${otherUser.firstName.toLowerCase()}`, dmChannel._id as mongoose.Types.ObjectId);
        console.log(`  Created DM with: ${otherUser.firstName} ${otherUser.lastName}`);
      }
    }

    // Create messages
    console.log('Creating messages...');
    let messageCount = 0;
    const baseTime = new Date();
    baseTime.setHours(baseTime.getHours() - 24); // Start from 24 hours ago

    for (const [channelName, messages] of Object.entries(CONVERSATIONS)) {
      const channelId = channelMap.get(channelName);
      if (!channelId) continue;

      for (let i = 0; i < messages.length; i++) {
        const senderIndex = i % teamMemberIds.length;
        const messageTime = new Date(baseTime.getTime() + (i * 30 * 60 * 1000)); // 30 min apart

        await ChatMessage.create({
          organizationId,
          channelId,
          senderId: teamMemberIds[senderIndex],
          content: messages[i],
          isEdited: false,
          isDeleted: false,
          createdAt: messageTime,
          updatedAt: messageTime,
        });
        messageCount++;
      }

      // Update channel's lastMessageAt
      await ChatChannel.findByIdAndUpdate(channelId, {
        lastMessageAt: new Date(baseTime.getTime() + (messages.length * 30 * 60 * 1000)),
      });
    }

    // Add some DM conversations
    const dmMessages = [
      { channel: 'dm-sarah', messages: [
        "Hey! Do you have a minute to discuss the client proposal?",
        "Sure! What's on your mind?",
        "I think we should include the premium support package.",
        "Good idea. I'll update the quote.",
        "Thanks! Let me know when it's ready for review.",
      ]},
      { channel: 'dm-mike', messages: [
        "Quick question about the API integration.",
        "Go ahead!",
        "What's the rate limit on the production endpoint?",
        "It's 1000 requests per minute. Want me to send the docs?",
        "That would be great, thanks!",
      ]},
      { channel: 'dm-emily', messages: [
        "Great job on the presentation today!",
        "Thanks! I was nervous but it went well.",
        "The client was really impressed.",
        "That's such a relief to hear!",
        "Keep up the great work! 👏",
      ]},
    ];

    for (const dm of dmMessages) {
      const channelId = channelMap.get(dm.channel);
      if (!channelId) continue;

      for (let i = 0; i < dm.messages.length; i++) {
        // Alternate between target user and the other person
        const senderId = i % 2 === 0 ? targetUser._id : teamMemberIds[1 + dmMessages.indexOf(dm)];
        const messageTime = new Date(baseTime.getTime() + (i * 15 * 60 * 1000)); // 15 min apart

        await ChatMessage.create({
          organizationId,
          channelId,
          senderId,
          content: dm.messages[i],
          isEdited: false,
          isDeleted: false,
          createdAt: messageTime,
          updatedAt: messageTime,
        });
        messageCount++;
      }

      await ChatChannel.findByIdAndUpdate(channelId, {
        lastMessageAt: new Date(baseTime.getTime() + (dm.messages.length * 15 * 60 * 1000)),
      });
    }

    console.log('');
    console.log('='.repeat(50));
    console.log('Chat demo data created successfully!');
    console.log('='.repeat(50));
    console.log(`User: ${TARGET_EMAIL}`);
    console.log(`Team members: ${teamMemberIds.length}`);
    console.log(`Channels: ${channelMap.size}`);
    console.log(`Messages: ${messageCount}`);
    console.log('='.repeat(50));

  } catch (error) {
    console.error('Error seeding chat demo data:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

seedChatDemo()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
