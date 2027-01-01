const mongoose = require('mongoose');

//Defining Schema
const tourSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'It should be a name'],
      unique: true,
      trim: true,
      maxlength: [40, 'a tour can have 40'],
      minlength: [5, 'a tour can have 10'],
    },

    duration: {
      type: Number,
      required: [true, 'A tour must have durations'],
    },
    maxgroupSize: {
      type: Number,
      required: [true, 'A tour must have Group size'],
    },
    difficulty: {
      type: String,
      required: [true, 'A tour must have Diffuclity'],
      enum: {
        values: ['easy', 'medium', 'difficult'],
        message: 'a data Must have this',
      },
    },
    ratingsAverage: {
      type: Number,
      required: true,
      default: 4.5,
      min: [1, 'a rate must must have 1'],
      max: [5, 'a rate must must have 5'],
      set: (val) => Math.round(val * 10) / 10,
    },
    ratingQunatity: {
      type: Number,
      default: 0,
    },
    price: {
      type: Number,
      required: true,
    },

    discount: Number,

    priceDiscount: {
      type: String,
      trim: true,
      validate: {
        validator: function (val) {
          return val > this.price;
        },
        message: 'Discount cant be apply greater than price',
      },
    },
    description: {
      type: String,
      trim: true,
    },
    imageCover: {
      type: String,
      required: [true, 'A tour Must have array'],
    },
    images: [String],

    createdAt: {
      type: Date,
      default: Date.now(),
      select: false,
    },
    scerateTour: {
      type: Boolean,
      default: false,
    },

    startDates: [Date],

    startLocation: {
      // GeoJSON
      type: {
        type: String,
        default: 'points',
      },
      coordinates: [Number],
      address: String,
      description: String,
    },

    locations: [
      {
        type: String,
        default: 'point',
        enum: ['point'],
      },
      {
        coordinates: [Number],
        address: String,
        description: String,
        day: Number,
      },
    ],

    // guides: Array,

    guides: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
);


// Mongooose Doucment Middleware only works on save and create
tourSchema.pre('save', function (next) {
  console.log('Will Data Save');
  next();
});

tourSchema.post('save', function (doc, next) {
  console.log('new doc', doc);
  next();
});

//Query Middleware
tourSchema.pre(/^find/, function (next) {
  this.find({ scerateTour: { $ne: true } });
  this.start = Date.now();
  next();
});

tourSchema.pre(/^find/, function (doc, next) {
  console.log(`${Date.now() - this.start}`);
  next();
});

// Embedding for Gudies in Tour
tourSchema.pre('save', async function (next) {
  const gudiesPromises = this.guides.map(async (id) => await User.findById(id));
  this.guides = await Promise.all(gudiesPromises);
  next();
});

// Virtual populate
tourSchema.virtual('reviews', {
  ref: 'Review',
  foreignField: 'tour',
  localField: '_id',
});


// Index
tourSchema.index({ price: 1, rateAverage: -1 });
tourSchema.index({ slug: 1 });
tourSchema.index({ startLocation: '2dsphere' });

// Slugify 
// The slugify package in Node.js is used to convert normal text into a URL-friendly string called a slug.
// name: "The Forest Hiker Tour"
// https://example.com/tours/the-forest-hiker-tour

const Tour = mongoose.model('Tour', tourSchema);

module.exports = Tour;
